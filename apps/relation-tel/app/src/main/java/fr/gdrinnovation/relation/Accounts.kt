package fr.gdrinnovation.relation

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object Accounts {
    private const val PREFS = "relation"

    data class Saved(val email: String, val password: String)

    private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun isActive(context: Context): Boolean {
        val stored = prefs(context)
        return stored.getBoolean("active", false) || stored.getString("token", "").orEmpty().isNotBlank()
    }

    fun remember(context: Context, email: String, password: String) {
        val clean = email.trim()
        val stored = prefs(context)
        val previous = stored.getString("email", "").orEmpty()
        if (previous.isNotBlank() && !previous.equals(clean, ignoreCase = true)) {
            Outbox.clear(context)
            stored.edit().remove("callCache").remove("token").commit()
        }
        val list = JSONArray()
        list.put(JSONObject().put("email", clean).put("password", password))
        val older = readAccounts(stored.getString("accounts", "[]"))
        for (row in older) {
            if (list.length() >= 6) break
            if (row.email.equals(clean, ignoreCase = true)) continue
            list.put(JSONObject().put("email", row.email).put("password", row.password))
        }
        stored.edit()
            .putString("accounts", list.toString())
            .putString("email", clean)
            .putString("password", password)
            .putBoolean("active", true)
            .commit()
    }

    fun saved(context: Context): List<Saved> = readAccounts(prefs(context).getString("accounts", "[]"))

    fun closeSession(context: Context) {
        prefs(context).edit().putBoolean("active", false).remove("token").commit()
    }

    fun saveSession(context: Context, token: String, entreprise: String) {
        val editor = prefs(context).edit()
            .putString("token", token)
            .putBoolean("active", true)
            .putLong("loginRetryAt", 0)
        if (entreprise.isNotBlank()) editor.putString("entreprise", entreprise)
        editor.commit()
    }

    fun saveCalls(context: Context, rows: List<Api.CallRow>) {
        val array = JSONArray()
        for (row in rows) {
            array.put(
                JSONObject()
                    .put("id", row.id)
                    .put("at", row.at)
                    .put("telephone", row.telephone)
                    .put("clientNom", row.clientNom)
                    .put("contactNom", row.contactNom)
                    .put("devis", row.devis)
                    .put("dossiers", row.dossiers)
                    .put("noted", row.noted)
                    .put("ordinateur", row.ordinateur)
            )
        }
        prefs(context).edit().putString("callCache", array.toString()).commit()
    }

    fun loadCalls(context: Context): List<Api.CallRow> {
        val raw = prefs(context).getString("callCache", "").orEmpty()
        if (raw.isBlank()) return emptyList()
        return try {
            val array = JSONArray(raw)
            val out = ArrayList<Api.CallRow>()
            for (i in 0 until array.length()) {
                val row = array.optJSONObject(i) ?: continue
                out.add(
                    Api.CallRow(
                        id = row.optString("id"),
                        at = row.optString("at"),
                        telephone = row.optString("telephone"),
                        clientNom = row.optString("clientNom"),
                        contactNom = row.optString("contactNom"),
                        devis = row.optString("devis"),
                        dossiers = row.optString("dossiers"),
                        noted = row.optBoolean("noted"),
                        ordinateur = row.optBoolean("ordinateur")
                    )
                )
            }
            out
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun mergeCalls(previous: List<Api.CallRow>, fresh: List<Api.CallRow>): List<Api.CallRow> {
        val prevByKey = previous.associateBy { Phone.key(it.telephone, it.at) }
        val seen = HashSet<String>()
        val out = ArrayList<Api.CallRow>()
        for (row in fresh) {
            val key = Phone.key(row.telephone, row.at)
            if (!seen.add(key)) continue
            val old = prevByKey[key]
            out.add(
                if (old == null) row else row.copy(
                    id = row.id.ifBlank { old.id },
                    clientNom = row.clientNom.ifBlank { old.clientNom },
                    contactNom = row.contactNom.ifBlank { old.contactNom },
                    devis = row.devis.ifBlank { old.devis },
                    dossiers = row.dossiers.ifBlank { old.dossiers },
                    noted = row.noted || old.noted,
                    ordinateur = row.ordinateur || old.ordinateur
                )
            )
        }
        for (old in previous) {
            if (seen.add(Phone.key(old.telephone, old.at))) out.add(old)
        }
        return out.take(40)
    }

    private fun readAccounts(raw: String?): List<Saved> {
        if (raw.isNullOrBlank()) return emptyList()
        return try {
            val array = JSONArray(raw)
            val out = ArrayList<Saved>()
            for (i in 0 until array.length()) {
                val row = array.optJSONObject(i) ?: continue
                val email = row.optString("email")
                val password = row.optString("password")
                if (email.isNotBlank() && password.isNotBlank()) out.add(Saved(email, password))
            }
            out
        } catch (_: Exception) {
            emptyList()
        }
    }
}
