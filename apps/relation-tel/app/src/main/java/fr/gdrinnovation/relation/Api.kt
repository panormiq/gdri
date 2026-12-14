package fr.gdrinnovation.relation

import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

class AuthException(message: String) : IllegalStateException(message)

class ApiException(val code: Int, message: String) : IllegalStateException(message)

class Api(private val base: String, private val token: String) {
    data class CallRow(
        val id: String,
        val at: String,
        val telephone: String,
        val clientNom: String,
        val contactNom: String,
        val devis: String,
        val dossiers: String,
        val noted: Boolean,
        val ordinateur: Boolean = false,
        val direction: String = ""
    )

    fun login(email: String, password: String): String {
        val body = JSONObject()
        body.put("email", email)
        body.put("password", password)
        val response = request("POST", "/auth/login-gdri", body, "")
        val data = response.optJSONObject("data") ?: JSONObject()
        val token = data.optString("token")
        if (token.isBlank()) throw IllegalStateException(response.optString("message", "Connexion impossible"))
        entrepriseName = data.optString("entrepriseName")
        return token
    }

    var entrepriseName: String = ""
        private set

    fun importCalls(calls: JSONArray): List<CallRow> {
        val body = JSONObject()
        body.put("appels", calls)
        val response = request("POST", "/prospect/appels", body, token)
        return rows(response)
    }

    fun listCalls(): List<CallRow> {
        val response = request("GET", "/prospect/appels", null, token)
        return rows(response)
    }

    fun attach(id: String, ficheId: String, entreprise: String, nom: String, projectId: String = ""): CallRow {
        val body = JSONObject()
        if (ficheId.isNotBlank()) body.put("ficheId", ficheId)
        body.put("entreprise", entreprise)
        body.put("nom", nom)
        if (projectId.isNotBlank()) body.put("projectId", projectId)
        val response = request("POST", "/prospect/appels/$id/associer", body, token)
        return one(response)
    }

    fun fiches(): List<Pair<String, String>> {
        val response = request("GET", "/prospect/fiches?limit=200", null, token)
        val data = response.optJSONArray("data") ?: JSONArray()
        val out = ArrayList<Pair<String, String>>()
        for (i in 0 until data.length()) {
            val row = data.getJSONObject(i)
            out.add(row.optString("id") to row.optString("raisonSociale"))
        }
        return out
    }

    data class ClientRow(
        val id: String,
        val nom: String,
        val ville: String,
        val type: String,
        val contact: String,
        val telephone: String = "",
        val email: String = ""
    )

    data class DossierRow(val id: String, val title: String, val reference: String, val status: String)

    data class Achat(val numero: String, val statut: String)

    data class DevisRow(
        val id: String,
        val numero: String,
        val objet: String,
        val statut: String,
        val client: String,
        val enCours: Boolean,
        val reference: String = "",
        val commandeNumero: String = "",
        val commandeStatut: String = "",
        val fournisseurs: List<Achat> = emptyList(),
        val envoyeAt: String = "",
        val telephone: String = "",
        val email: String = ""
    )

    data class Suivi(val dossier: DossierRow?, val dossiers: List<DossierRow>, val devis: List<DevisRow>)

    fun clients(): List<ClientRow> {
        val response = request("GET", "/prospect/fiches?limit=200", null, token)
        val data = response.optJSONArray("data") ?: JSONArray()
        val out = ArrayList<ClientRow>()
        for (i in 0 until data.length()) {
            val row = data.getJSONObject(i)
            val people = row.optJSONArray("contacts")
            val first = if (people != null && people.length() > 0) people.optJSONObject(0) else null
            val contact = listOf(first?.optString("prenom").orEmpty(), first?.optString("nom").orEmpty())
                .filter { it.isNotBlank() }
                .joinToString(" ")
            out.add(
                ClientRow(
                    id = row.optString("id"),
                    nom = row.optString("raisonSociale"),
                    ville = row.optString("ville"),
                    type = row.optString("type").ifBlank { "prospect" },
                    contact = contact,
                    telephone = first?.optString("telephone").orEmpty().ifBlank { row.optString("telephone") },
                    email = first?.optString("email").orEmpty().ifBlank { row.optString("email") }
                )
            )
        }
        return out
    }

    fun suivi(q: String, projectId: String): Suivi {
        val path = buildString {
            append("/prospect/suivi?q=")
            append(URLEncoder.encode(q, Charsets.UTF_8.name()))
            if (projectId.isNotBlank()) {
                append("&projectId=")
                append(URLEncoder.encode(projectId, Charsets.UTF_8.name()))
            }
        }
        val data = request("GET", path, null, token).optJSONObject("data") ?: JSONObject()
        return Suivi(
            dossier = data.optJSONObject("dossier")?.let { parseDossier(it) },
            dossiers = parseDossiers(data.optJSONArray("dossiers")),
            devis = parseDevis(data.optJSONArray("devis"))
        )
    }

    private fun parseDossiers(data: JSONArray?): List<DossierRow> {
        if (data == null) return emptyList()
        val out = ArrayList<DossierRow>()
        for (i in 0 until data.length()) data.optJSONObject(i)?.let { out.add(parseDossier(it)) }
        return out
    }

    private fun parseDossier(row: JSONObject): DossierRow {
        return DossierRow(
            id = row.optString("id"),
            title = row.optString("title").ifBlank { "Dossier" },
            reference = row.optString("reference"),
            status = row.optString("status")
        )
    }

    private fun parseDevis(data: JSONArray?): List<DevisRow> {
        if (data == null) return emptyList()
        val out = ArrayList<DevisRow>()
        for (i in 0 until data.length()) {
            val row = data.optJSONObject(i) ?: continue
            val achats = ArrayList<Achat>()
            val linked = row.optJSONArray("fournisseurs")
            if (linked != null) {
                for (j in 0 until linked.length()) {
                    val item = linked.optJSONObject(j) ?: continue
                    val numero = item.optString("numero")
                    if (numero.isBlank()) continue
                    achats.add(Achat(numero, item.optString("statut")))
                }
            }
            out.add(
                DevisRow(
                    id = row.optString("id"),
                    numero = row.optString("numero").ifBlank { "Devis" },
                    objet = row.optString("objet"),
                    statut = row.optString("statut"),
                    client = row.optString("client"),
                    enCours = row.optBoolean("enCours"),
                    reference = row.optString("reference"),
                    commandeNumero = row.optString("commandeNumero"),
                    commandeStatut = row.optString("commandeStatut"),
                    fournisseurs = achats,
                    envoyeAt = row.optString("envoyeAt"),
                    telephone = row.optString("telephone"),
                    email = row.optString("email")
                )
            )
        }
        return out
    }

    data class BienRow(
        val id: String,
        val titre: String,
        val type: String,
        val adresse: String,
        val proprietaire: String,
        val reference: String
    )

    data class Rappel(val dossierId: String, val etape: String, val titre: String, val at: String)

    fun rappels(): List<Rappel> {
        val data = request("GET", "/affaire/dossiers", null, token).optJSONArray("data") ?: return emptyList()
        val now = System.currentTimeMillis()
        val out = ArrayList<Rappel>()
        for (i in 0 until data.length()) {
            val row = data.optJSONObject(i) ?: continue
            val map = row.optJSONObject("rendezVousEtapes") ?: continue
            val keys = map.keys()
            while (keys.hasNext()) {
                val key = keys.next()
                val item = map.optJSONObject(key) ?: continue
                if (item.optBoolean("rappelVu", false)) continue
                val rappelAt = item.optString("rappelAt")
                val at = item.optString("at")
                if (rappelAt.isBlank() || at.isBlank()) continue
                val rappelMs = runCatching { java.time.Instant.parse(rappelAt).toEpochMilli() }.getOrNull() ?: continue
                val atMs = runCatching { java.time.Instant.parse(at).toEpochMilli() }.getOrNull() ?: continue
                if (rappelMs <= now && atMs > now) {
                    out.add(Rappel(row.optString("id"), key, row.optString("titre").ifBlank { "Rendez-vous" }, at))
                }
            }
        }
        return out
    }

    fun rappelVu(dossierId: String, etape: String) {
        dossierPost(dossierId, "actions", JSONObject().put("code", "rappel-vu").put("etape", etape))
    }

    fun biens(): List<BienRow> {
        val data = request("GET", "/affaire/dossiers", null, token).optJSONArray("data") ?: JSONArray()
        val out = ArrayList<BienRow>()
        for (i in 0 until data.length()) {
            val row = data.optJSONObject(i) ?: continue
            val people = row.optJSONArray("contacts")
            val first = if (people != null && people.length() > 0) people.optJSONObject(0) else null
            val owner = listOf(first?.optString("prenom").orEmpty(), first?.optString("nom").orEmpty())
                .filter { it.isNotBlank() }
                .joinToString(" ")
            val kind = when (row.optString("bien")) {
                "maison" -> "Maison"
                "appartement" -> "Appartement"
                "terrain" -> "Terrain"
                else -> row.optString("bien")
            }
            out.add(
                BienRow(
                    id = row.optString("id"),
                    titre = row.optString("titre"),
                    type = kind,
                    adresse = row.optString("adresseLigne"),
                    proprietaire = owner,
                    reference = row.optString("reference")
                )
            )
        }
        return out
    }

    data class BienAction(val label: String, val hint: String, val kind: String, val body: String)

    data class BienFiche(
        val titre: String,
        val meta: String,
        val etape: String,
        val rendezVous: String,
        val contactId: String,
        val actions: List<BienAction>
    )

    data class Diagnostiqueur(val id: String, val nom: String)

    fun bien(id: String): BienFiche {
        val data = request("GET", "/affaire/dossiers/$id", null, token).optJSONObject("data") ?: JSONObject()
        val dossier = data.optJSONObject("dossier") ?: JSONObject()
        val besoins = data.optJSONObject("besoins") ?: JSONObject()
        val contacts = dossier.optJSONArray("contacts") ?: JSONArray()
        val seller = contactOf(contacts)
        val actions = ArrayList<BienAction>()
        val gate = data.optJSONObject("actions")?.optJSONArray("items") ?: JSONArray()
        for (i in 0 until gate.length()) {
            val item = gate.optJSONObject(i) ?: continue
            val code = item.optString("code")
            val label = item.optString("label").ifBlank { code }
            if (code == "demander-dpe") {
                val docs = JSONArray().put(JSONObject().put("code", "dpe").put("label", "DPE"))
                actions.add(
                    BienAction(
                        label,
                        "",
                        "demande",
                        JSONObject().put("cible", "relance-vendeur").put("documents", docs).toString()
                    )
                )
            } else if (code.isNotBlank()) {
                actions.add(BienAction(label, "", "action", JSONObject().put("code", code).toString()))
            }
        }
        val groups = LinkedHashMap<String, MutableList<JSONObject>>()
        for (doc in missingDocs(besoins)) {
            val key = doc.optString("action").ifBlank { "relance-vendeur" }
            groups.getOrPut(key) { mutableListOf() }.add(doc)
        }
        for ((key, docs) in groups) {
            val names = docs.map { it.optString("label").ifBlank { it.optString("code") } }
                .filter { it.isNotBlank() }
                .distinct()
            val label = docs.first().optString("actionLabel").ifBlank { "Relancer" }
            val payloadDocs = JSONArray()
            docs.forEach { doc ->
                payloadDocs.put(
                    JSONObject()
                        .put("code", doc.optString("code"))
                        .put("partie", doc.optString("partie"))
                        .put("label", doc.optString("label"))
                )
            }
            val body = JSONObject().put("documents", payloadDocs)
            when (key) {
                "demande-devis" -> actions.add(BienAction(label, names.joinToString(", "), "devis", body.toString()))
                "relance-client" -> {
                    body.put("cible", "relance-client").put("personneId", clientId(contacts))
                    actions.add(BienAction(label, names.joinToString(", "), "demande", body.toString()))
                }
                else -> {
                    body.put("cible", "relance-vendeur")
                    actions.add(BienAction(label, names.joinToString(", "), "demande", body.toString()))
                }
            }
        }
        val contactId = seller?.optString("id").orEmpty()
        val confirm = JSONObject().put("cible", "rendez-vous").put("contactId", contactId)
        actions.add(BienAction("Planifier le rendez-vous", "", "plan", ""))
        actions.add(BienAction("Confirmer par mail", "", "demande", JSONObject(confirm.toString()).put("canal", "mail").toString()))
        actions.add(BienAction("Confirmer par texto", "", "sms", JSONObject(confirm.toString()).put("canal", "sms").toString()))
        actions.add(
            BienAction(
                "Envoyer Préparation R1",
                "",
                "demande",
                JSONObject().put("cible", "preparatif").put("contactId", contactId).toString()
            )
        )
        val title = dossier.optString("titre").ifBlank { dossier.optString("adresseLigne") }.ifBlank { "Bien" }
        val kind = when (dossier.optString("bien")) {
            "maison" -> "Maison"
            "appartement" -> "Appartement"
            "terrain" -> "Terrain"
            else -> dossier.optString("bienLabel").ifBlank { dossier.optString("bien") }
        }
        val owner = listOf(seller?.optString("prenom").orEmpty(), seller?.optString("nom").orEmpty())
            .filter { it.isNotBlank() }
            .joinToString(" ")
        val meta = listOf(kind, owner, dossier.optString("adresseLigne"))
            .filter { it.isNotBlank() && it != title }
            .joinToString(" · ")
        return BienFiche(
            titre = title,
            meta = meta,
            etape = besoins.optString("label").ifBlank { "Prospect" },
            rendezVous = dossier.optJSONObject("rendezVous")?.optString("at").orEmpty(),
            contactId = contactId,
            actions = actions
        )
    }

    fun diagnostiqueurs(dossierId: String): List<Diagnostiqueur> {
        val data = request(
            "GET",
            "/affaire/diagnostiqueurs?dossierId=${URLEncoder.encode(dossierId, "UTF-8")}",
            null,
            token
        ).optJSONArray("data") ?: JSONArray()
        val out = ArrayList<Diagnostiqueur>()
        for (i in 0 until data.length()) {
            val row = data.optJSONObject(i) ?: continue
            val nom = listOf(row.optString("prenom"), row.optString("nom")).filter { it.isNotBlank() }.joinToString(" ")
            out.add(Diagnostiqueur(row.optString("id"), nom.ifBlank { row.optString("email") }.ifBlank { "Diagnostiqueur" }))
        }
        return out
    }

    fun dossierPost(id: String, path: String, body: JSONObject): JSONObject {
        return request("POST", "/affaire/dossiers/$id/$path", body, token).optJSONObject("data") ?: JSONObject()
    }

    private fun missingDocs(besoins: JSONObject): List<JSONObject> {
        val seen = HashSet<String>()
        val out = ArrayList<JSONObject>()
        fun take(array: JSONArray?) {
            if (array == null) return
            for (i in 0 until array.length()) {
                val doc = array.optJSONObject(i) ?: continue
                if (doc.optBoolean("present")) continue
                val key = doc.optString("code") + ":" + doc.optString("partie")
                if (!seen.add(key)) continue
                out.add(doc)
            }
        }
        take(besoins.optJSONArray("documents"))
        take(besoins.optJSONArray("suite"))
        return out
    }

    private fun contactOf(contacts: JSONArray): JSONObject? {
        var principal: JSONObject? = null
        var first: JSONObject? = null
        for (i in 0 until contacts.length()) {
            val row = contacts.optJSONObject(i) ?: continue
            if (first == null) first = row
            if (fold(row.optString("fonction")) == "vendeur") return row
            if (principal == null && row.optBoolean("principal")) principal = row
        }
        return principal ?: first
    }

    private fun clientId(contacts: JSONArray): String {
        for (i in 0 until contacts.length()) {
            val row = contacts.optJSONObject(i) ?: continue
            if (row.optString("email").isNotBlank() && row.optString("id").isNotBlank()) {
                return "contact:" + row.optString("id")
            }
        }
        return ""
    }

    private fun fold(value: String): String {
        return java.text.Normalizer.normalize(value, java.text.Normalizer.Form.NFD)
            .replace(Regex("\\p{Mn}+"), "")
            .lowercase()
    }

    data class Proposal(val id: String, val telephone: String, val nom: String)

    fun nextProposal(): Proposal? {
        val response = request("GET", "/prospect/appels/a-passer", null, token)
        val data = response.optJSONObject("data") ?: return null
        val id = data.optString("id")
        if (id.isBlank()) return null
        return Proposal(id, data.optString("telephone"), data.optString("nom"))
    }

    fun consumeProposal(id: String) {
        request("POST", "/prospect/appels/a-passer/$id/consommer", JSONObject(), token)
    }

    fun calls(): List<CallRow> {
        val data = request("GET", "/prospect/appels", null, token).optJSONArray("data") ?: JSONArray()
        val out = ArrayList<CallRow>()
        for (i in 0 until data.length()) out.add(parse(data.getJSONObject(i)))
        return out
    }

    fun deleteCall(id: String) {
        request("DELETE", "/prospect/appels/$id", null, token)
    }

    fun note(id: String, text: String) {
        val body = JSONObject()
        body.put("texte", text)
        request("POST", "/prospect/appels/$id/note", body, token)
    }

    data class MailDraft(val to: String, val sujet: String, val texte: String)

    fun devisMailPreview(id: String): MailDraft {
        val data = request("POST", "/prospect/devis/$id/mail/apercu", JSONObject(), token)
            .optJSONObject("data") ?: JSONObject()
        return MailDraft(data.optString("to"), data.optString("sujet"), data.optString("texte"))
    }

    fun devisEchange(id: String, canal: String, texte: String = "", sujet: String = "") {
        val body = JSONObject()
        body.put("canal", canal)
        if (texte.isNotBlank()) body.put("texte", texte)
        if (sujet.isNotBlank()) body.put("sujet", sujet)
        request("POST", "/prospect/devis/$id/echange", body, token)
    }

    fun devisEtat(id: String, statut: String, reference: String = "", sansBon: Boolean = false) {
        val body = JSONObject()
        body.put("statut", statut)
        if (reference.isNotBlank()) body.put("referenceClient", reference)
        if (sansBon) body.put("sansBonCommandeClient", true)
        request("POST", "/prospect/devis/$id/etat", body, token)
    }

    fun share(canal: String, text: String, email: String, telephone: String = "") {
        val body = JSONObject()
        body.put("canal", canal)
        body.put("texte", text)
        if (email.isNotBlank()) body.put("email", email)
        if (telephone.isNotBlank()) body.put("telephone", telephone)
        request("POST", "/prospect/partages", body, token)
    }

    private fun rows(response: JSONObject): List<CallRow> {
        val data = response.optJSONArray("data") ?: JSONArray()
        val out = ArrayList<CallRow>()
        for (i in 0 until data.length()) out.add(parse(data.getJSONObject(i)))
        return out
    }

    private fun one(response: JSONObject): CallRow {
        return parse(response.optJSONObject("data") ?: JSONObject())
    }

    private fun parse(item: JSONObject): CallRow {
        val devis = item.optJSONArray("devis") ?: JSONArray()
        val dossiers = item.optJSONArray("dossiers") ?: JSONArray()
        val devisText = (0 until devis.length()).joinToString(" · ") { index ->
            val row = devis.getJSONObject(index)
            row.optString("numero").ifBlank { "Devis" }
        }
        val dossierText = (0 until dossiers.length()).joinToString(" · ") { index ->
            dossiers.getJSONObject(index).optString("title")
        }
        return CallRow(
            id = item.optString("id"),
            at = item.optString("at"),
            telephone = item.optString("telephone"),
            clientNom = item.optString("clientNom"),
            contactNom = item.optString("contactNom"),
            devis = devisText,
            dossiers = dossierText,
            noted = item.optBoolean("noted"),
            ordinateur = item.optBoolean("ordinateur"),
            direction = item.optString("direction")
        )
    }

    private fun request(method: String, path: String, body: JSONObject?, bearer: String): JSONObject {
        val root = base.trimEnd('/')
        val prefix = if (root.endsWith("/api")) root else "$root/api"
        return exchange(method, prefix + path, body, bearer, 0)
    }

    private fun exchange(method: String, target: String, body: JSONObject?, bearer: String, hop: Int): JSONObject {
        val connection = (URL(target).openConnection() as HttpURLConnection)
        connection.instanceFollowRedirects = false
        connection.requestMethod = method
        connection.setRequestProperty("Accept", "application/json")
        connection.setRequestProperty("User-Agent", "Relation/1.0 (Android)")
        connection.connectTimeout = 20000
        connection.readTimeout = 20000
        if (bearer.isNotBlank()) connection.setRequestProperty("Authorization", "Bearer $bearer")
        if (body != null && method != "GET") {
            val bytes = body.toString().toByteArray(Charsets.UTF_8)
            connection.doOutput = true
            connection.setRequestProperty("Content-Type", "application/json")
            connection.setFixedLengthStreamingMode(bytes.size)
            connection.outputStream.use { it.write(bytes) }
        }
        val code = connection.responseCode
        if (code in 300..399 && hop < 3) {
            val location = connection.getHeaderField("Location").orEmpty()
            if (location.isNotBlank()) {
                val next = secure(URL(URL(target), location).toString())
                return exchange(method, next, body, bearer, hop + 1)
            }
        }
        val stream = if (code in 200..299) connection.inputStream else connection.errorStream
        val text = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty().trim()
        if (code == 401 || code == 403) throw AuthException("Session expirée")
        if (text.startsWith("<")) {
            throw IllegalStateException("Le serveur a renvoyé une page web à la place de la connexion.")
        }
        val json = if (text.isBlank()) JSONObject() else JSONObject(text)
        val failed = code !in 200..299 || (json.has("success") && !json.getBoolean("success"))
        if (failed) throw ApiException(code, json.optString("message", "Erreur $code"))
        return json
    }

    private fun secure(url: String): String {
        val https = if (url.startsWith("http://")) "https://" + url.removePrefix("http://") else url
        return https.replace(Regex("(?<!:)/{2,}"), "/")
    }
}
