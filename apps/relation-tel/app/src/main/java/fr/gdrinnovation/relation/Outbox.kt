package fr.gdrinnovation.relation

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.locks.ReentrantLock

data class SyncResult(val sent: Boolean, val rows: List<Api.CallRow>?, val message: String)

object Outbox {
    private const val PREFS = "relation"
    private val gate = Any()
    private val flushLock = ReentrantLock()

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun count(context: Context): Int {
        val box = read(prefs(context))
        var total = 0
        for (i in 0 until box.length()) {
            val item = box.optJSONObject(i) ?: continue
            if (item.optString("type") == "import") total += item.optJSONArray("calls")?.length() ?: 0
            else total += 1
        }
        return total
    }

    fun clear(context: Context) {
        synchronized(gate) {
            prefs(context).edit().remove("outbox").commit()
        }
    }

    fun enqueueImport(context: Context, calls: JSONArray) {
        if (calls.length() == 0) return
        synchronized(gate) {
            val stored = prefs(context)
            val box = read(stored)
            var current: JSONObject? = null
            val rest = JSONArray()
            for (i in 0 until box.length()) {
                val item = box.optJSONObject(i) ?: continue
                if (item.optString("type") == "import" && current == null) current = item else rest.put(item)
            }
            val merged = JSONArray()
            val seen = HashSet<String>()
            fun add(call: JSONObject) {
                val at = Phone.canon(call.optString("at"))
                val number = call.optString("number").ifBlank { call.optString("telephone") }
                if (Phone.digits(number).isBlank()) return
                if (!seen.add(Phone.key(number, at))) return
                call.put("number", number)
                call.put("at", at)
                merged.put(call)
            }
            val existing = current?.optJSONArray("calls") ?: JSONArray()
            for (i in 0 until existing.length()) existing.optJSONObject(i)?.let { add(JSONObject(it.toString())) }
            for (i in 0 until calls.length()) calls.optJSONObject(i)?.let { add(JSONObject(it.toString())) }
            val item = JSONObject()
                .put("id", current?.optString("id").orEmpty().ifBlank { UUID.randomUUID().toString() })
                .put("type", "import")
                .put("calls", merged)
                .put("tries", current?.optInt("tries") ?: 0)
            val out = JSONArray().put(item)
            for (i in 0 until rest.length()) out.put(rest.getJSONObject(i))
            stored.edit().putString("outbox", out.toString()).commit()
        }
    }

    fun enqueueNote(context: Context, key: String, serverId: String, texte: String) {
        replace(context, "note", key) {
            it.put("serverId", serverId).put("texte", texte)
        }
    }

    fun enqueueAttach(
        context: Context,
        key: String,
        serverId: String,
        ficheId: String,
        entreprise: String,
        nom: String,
        projectId: String = ""
    ) {
        replace(context, "attach", key) {
            it.put("serverId", serverId)
                .put("ficheId", ficheId)
                .put("entreprise", entreprise)
                .put("nom", nom)
                .put("projectId", projectId)
        }
    }

    fun enqueueShare(context: Context, canal: String, texte: String, email: String, telephone: String = "") {
        synchronized(gate) {
            val stored = prefs(context)
            val box = read(stored)
            box.put(
                JSONObject()
                    .put("id", UUID.randomUUID().toString())
                    .put("type", "share")
                    .put("canal", canal)
                    .put("texte", texte)
                    .put("email", email)
                    .put("telephone", telephone)
                    .put("tries", 0)
            )
            stored.edit().putString("outbox", box.toString()).commit()
        }
    }

    fun pendingKeys(context: Context): Set<String> {
        val box = read(prefs(context))
        val keys = HashSet<String>()
        for (i in 0 until box.length()) {
            val item = box.optJSONObject(i) ?: continue
            when (item.optString("type")) {
                "import" -> {
                    val calls = item.optJSONArray("calls") ?: continue
                    for (c in 0 until calls.length()) {
                        val call = calls.optJSONObject(c) ?: continue
                        keys.add(Phone.key(call.optString("number"), call.optString("at")))
                    }
                }
                "note", "attach" -> keys.add(item.optString("key"))
            }
        }
        return keys
    }

    fun flush(context: Context, refreshList: Boolean): SyncResult {
        flushLock.lock()
        try {
            if (!Accounts.isActive(context)) return SyncResult(false, null, "")
            if (!Net.online(context)) {
                return SyncResult(false, null, "Hors ligne. L'envoi se fera au retour du réseau.")
            }
            val stored = prefs(context)
            val server = MainActivity.SERVER
            var token = stored.getString("token", "").orEmpty()
            if (token.isBlank()) {
                token = login(context, server) ?: return SyncResult(false, null, stored.getString("syncError", "Connexion impossible.").orEmpty())
            }
            val snapshot = synchronized(gate) { read(stored).toString() }
            val done = HashSet<String>()
            val sentKeys = HashSet<String>()
            val tries = HashMap<String, Int>()
            val imported = ArrayList<Api.CallRow>()
            try {
                deliver(context, server, token, snapshot, done, sentKeys, tries, imported)
            } catch (error: AuthException) {
                stored.edit().remove("token").commit()
                token = login(context, server) ?: run {
                    keep(context, done, sentKeys, tries)
                    return SyncResult(false, null, stored.getString("syncError", error.message ?: "Session expirée").orEmpty())
                }
                try {
                    deliver(context, server, token, snapshot, done, sentKeys, tries, imported)
                } catch (again: AuthException) {
                    stored.edit()
                        .remove("token")
                        .putLong("loginRetryAt", System.currentTimeMillis() + 15 * 60_000L)
                        .commit()
                    keep(context, done, sentKeys, tries)
                    return SyncResult(false, null, again.message ?: "Session expirée")
                } catch (again: RetryLater) {
                    keep(context, done, sentKeys, tries)
                    return SyncResult(false, null, again.message ?: "Réseau indisponible.")
                }
            } catch (error: RetryLater) {
                keep(context, done, sentKeys, tries)
                return SyncResult(false, null, error.message ?: "Réseau indisponible.")
            }
            keep(context, done, sentKeys, tries)
            val rows = refresh(context, server, token, refreshList, imported)
            val left = count(context)
            val message = if (left == 0) "Envoyé." else "Encore $left élément(s) à envoyer."
            return SyncResult(left == 0, rows, message)
        } finally {
            flushLock.unlock()
        }
    }

    private fun deliver(
        context: Context,
        server: String,
        token: String,
        snapshot: String,
        done: MutableSet<String>,
        sentKeys: MutableSet<String>,
        tries: MutableMap<String, Int>,
        imported: MutableList<Api.CallRow>
    ) {
        val api = Api(server, token)
        val box = JSONArray(snapshot)
        val ids = HashMap<String, String>()
        for (row in Accounts.loadCalls(context)) {
            if (row.id.isNotBlank()) ids.putIfAbsent(Phone.key(row.telephone, row.at), row.id)
        }
        for (i in 0 until box.length()) {
            val item = box.optJSONObject(i) ?: continue
            if (item.optString("type") != "import" || item.optString("id") in done) continue
            sendImport(api, item, done, sentKeys, tries, imported, ids)
        }
        for (row in imported) {
            if (row.id.isNotBlank()) ids[Phone.key(row.telephone, row.at)] = row.id
        }
        for (i in 0 until box.length()) {
            val item = box.optJSONObject(i) ?: continue
            if (item.optString("type") == "import" || item.optString("id") in done) continue
            sendOne(api, item, ids, done, tries)
        }
    }

    private fun sendImport(
        api: Api,
        item: JSONObject,
        done: MutableSet<String>,
        sentKeys: MutableSet<String>,
        tries: MutableMap<String, Int>,
        imported: MutableList<Api.CallRow>,
        ids: MutableMap<String, String>
    ) {
        val calls = item.optJSONArray("calls") ?: JSONArray()
        if (calls.length() == 0) {
            done.add(item.optString("id"))
            return
        }
        try {
            val rows = api.importCalls(calls)
            imported.addAll(rows)
            for (row in rows) {
                if (row.id.isNotBlank()) ids[Phone.key(row.telephone, row.at)] = row.id
            }
            for (i in 0 until calls.length()) {
                val call = calls.optJSONObject(i) ?: continue
                sentKeys.add(Phone.key(call.optString("number"), call.optString("at")))
            }
            done.add(item.optString("id"))
        } catch (error: AuthException) {
            throw error
        } catch (error: Exception) {
            fail(item, error, done, tries)
        }
    }

    private fun sendOne(
        api: Api,
        item: JSONObject,
        ids: Map<String, String>,
        done: MutableSet<String>,
        tries: MutableMap<String, Int>
    ) {
        try {
            when (item.optString("type")) {
                "note" -> {
                    val id = ids[item.optString("key")].orEmpty().ifBlank { item.optString("serverId") }
                    if (id.isBlank()) return
                    api.note(id, item.optString("texte"))
                    done.add(item.optString("id"))
                }
                "attach" -> {
                    val id = ids[item.optString("key")].orEmpty().ifBlank { item.optString("serverId") }
                    if (id.isBlank()) return
                    val row = api.attach(
                        id,
                        item.optString("ficheId"),
                        item.optString("entreprise"),
                        item.optString("nom"),
                        item.optString("projectId")
                    )
                    if (row.id.isNotBlank()) done.add(item.optString("id"))
                }
                "share" -> {
                    api.share(
                        item.optString("canal"),
                        item.optString("texte"),
                        item.optString("email"),
                        item.optString("telephone")
                    )
                    done.add(item.optString("id"))
                }
                else -> done.add(item.optString("id"))
            }
        } catch (error: AuthException) {
            throw error
        } catch (error: Exception) {
            fail(item, error, done, tries)
        }
    }

    private fun fail(item: JSONObject, error: Exception, done: MutableSet<String>, tries: MutableMap<String, Int>) {
        if (error is AuthException || retryable(error)) throw if (error is AuthException) error else RetryLater(error.message)
        val id = item.optString("id")
        val next = item.optInt("tries") + 1
        if (next >= 4) done.add(id) else tries[id] = next
    }

    private fun keep(context: Context, done: Set<String>, sentKeys: Set<String>, tries: Map<String, Int>) {
        synchronized(gate) {
            val stored = prefs(context)
            val current = read(stored)
            val out = JSONArray()
            for (i in 0 until current.length()) {
                val item = current.optJSONObject(i) ?: continue
                val id = item.optString("id")
                if (item.optString("type") == "import") {
                    val calls = item.optJSONArray("calls") ?: JSONArray()
                    val keepCalls = JSONArray()
                    for (c in 0 until calls.length()) {
                        val call = calls.optJSONObject(c) ?: continue
                        val key = Phone.key(call.optString("number"), call.optString("at"))
                        if (key !in sentKeys) keepCalls.put(call)
                    }
                    if (keepCalls.length() == 0) continue
                    item.put("calls", keepCalls)
                    tries[id]?.let { item.put("tries", it) }
                    out.put(item)
                } else if (id !in done) {
                    tries[id]?.let { item.put("tries", it) }
                    out.put(item)
                }
            }
            stored.edit().putString("outbox", out.toString()).commit()
        }
    }

    private fun refresh(
        context: Context,
        server: String,
        token: String,
        refreshList: Boolean,
        imported: List<Api.CallRow>
    ): List<Api.CallRow>? {
        if (refreshList) {
            try {
                val listed = Api(server, token).listCalls()
                Accounts.saveCalls(context, listed)
                return listed
            } catch (_: Exception) {
            }
        }
        if (imported.isEmpty()) return null
        val merged = Accounts.mergeCalls(Accounts.loadCalls(context), imported)
        Accounts.saveCalls(context, merged)
        return merged
    }

    private fun login(context: Context, server: String): String? {
        val stored = prefs(context)
        val now = System.currentTimeMillis()
        if (now < stored.getLong("loginRetryAt", 0)) return null
        val email = stored.getString("email", "").orEmpty()
        val password = stored.getString("password", "").orEmpty()
        if (email.isBlank() || password.isBlank()) {
            Accounts.closeSession(context)
            stored.edit()
                .putLong("loginRetryAt", now + 15 * 60_000L)
                .putString("syncError", "Ouvrez Relation et reconnectez-vous une fois.")
                .commit()
            return null
        }
        return try {
            val api = Api(server, "")
            val token = api.login(email, password)
            Accounts.saveSession(context, token, api.entrepriseName)
            stored.edit().remove("syncError").commit()
            token
        } catch (error: Exception) {
            val denied = !Net.isNetwork(error) && (error as? ApiException)?.code != 429
            if (denied) Accounts.closeSession(context)
            val wait = if (Net.isNetwork(error)) 60_000L else 15 * 60_000L
            stored.edit()
                .putLong("loginRetryAt", now + wait)
                .putString("syncError", error.message ?: "Connexion impossible.")
                .commit()
            null
        }
    }

    private fun replace(context: Context, type: String, key: String, fill: (JSONObject) -> Unit) {
        synchronized(gate) {
            val stored = prefs(context)
            val box = read(stored)
            val out = JSONArray()
            for (i in 0 until box.length()) {
                val item = box.optJSONObject(i) ?: continue
                if (item.optString("type") == type && item.optString("key") == key) continue
                out.put(item)
            }
            val created = JSONObject()
                .put("id", UUID.randomUUID().toString())
                .put("type", type)
                .put("key", key)
                .put("tries", 0)
            fill(created)
            out.put(created)
            stored.edit().putString("outbox", out.toString()).commit()
        }
    }

    private fun read(stored: android.content.SharedPreferences): JSONArray {
        return try {
            JSONArray(stored.getString("outbox", "[]"))
        } catch (_: Exception) {
            JSONArray()
        }
    }

    private fun retryable(error: Throwable): Boolean {
        if (Net.isNetwork(error)) return true
        val code = (error as? ApiException)?.code ?: return false
        return code == 429 || code >= 500
    }

    private class RetryLater(message: String?) : Exception(message)
}
