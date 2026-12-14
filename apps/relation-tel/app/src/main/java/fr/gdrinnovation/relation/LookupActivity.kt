package fr.gdrinnovation.relation

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.net.Uri
import android.os.Bundle
import android.speech.RecognizerIntent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.button.MaterialButton
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.Normalizer
import java.util.Locale

class LookupActivity : AppCompatActivity() {
    private val prefs by lazy { getSharedPreferences("relation", MODE_PRIVATE) }
    private val adapter by lazy { LookupAdapter(this) }

    private var query = ""
    private var projectId = ""
    private var tab = "dossiers"
    private var relanceOnly = false
    private var clients: List<Api.ClientRow> = emptyList()
    private var dossiers: List<Api.DossierRow> = emptyList()
    private var devis: List<Api.DevisRow> = emptyList()
    private var opened: Api.DossierRow? = null
    private var chosenClient: Api.ClientRow? = null
    private var chosenDevis: Api.DevisRow? = null
    private var callKey = ""
    private var callId = ""
    private var callClient = ""
    private var mailRow: Api.DevisRow? = null
    private var pendingCall: Api.DevisRow? = null
    private var callLeft = false
    private var noteField: EditText? = null

    private val dictate = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull().orEmpty().trim()
        val field = noteField ?: return@registerForActivityResult
        if (spoken.isBlank()) return@registerForActivityResult
        val current = field.text.toString().trim()
        field.setText(if (current.isBlank()) spoken else "$current $spoken")
        field.setSelection(field.text.length)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_lookup)
        query = intent.getStringExtra("q").orEmpty()
        callKey = intent.getStringExtra("callKey").orEmpty()
        callId = intent.getStringExtra("callId").orEmpty()
        callClient = intent.getStringExtra("callClient").orEmpty()
        findViewById<TextView>(R.id.lookup_q).text = query
        val list = findViewById<ListView>(R.id.lookup_list)
        list.adapter = adapter
        list.emptyView = findViewById(R.id.lookup_empty)
        list.setOnItemClickListener { _, _, position, _ -> onPick(position) }
        findViewById<MaterialButton>(R.id.lookup_back).setOnClickListener {
            if (mailOpen()) hideMail() else finish()
        }
        findViewById<MaterialButton>(R.id.mail_cancel).setOnClickListener { hideMail() }
        findViewById<MaterialButton>(R.id.mail_dictate).setOnClickListener {
            startDictate(findViewById(R.id.mail_body))
        }
        findViewById<MaterialButton>(R.id.mail_send).setOnClickListener { sendShownMail() }
        findViewById<MaterialButton>(R.id.lookup_go).setOnClickListener { search() }
        findViewById<MaterialButton>(R.id.lookup_clear).setOnClickListener {
            projectId = ""
            opened = null
            load()
        }
        findViewById<TextView>(R.id.lookup_q).setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) {
                search()
                true
            } else {
                false
            }
        }
        findViewById<MaterialButton>(R.id.tab_clients).setOnClickListener { showTab("clients") }
        findViewById<MaterialButton>(R.id.tab_dossiers).setOnClickListener { showTab("dossiers") }
        findViewById<MaterialButton>(R.id.tab_devis).setOnClickListener { showTab("devis") }
        relanceOnly = intent.getBooleanExtra("relance", false)
        intent.getStringExtra("tab")?.takeIf { it.isNotBlank() }?.let { tab = it }
        if (relanceOnly) {
            tab = "devis"
            findViewById<TextView>(R.id.lookup_title).text = "Devis sans réponse"
            findViewById<MaterialButton>(R.id.tab_clients).visibility = android.view.View.GONE
            findViewById<MaterialButton>(R.id.tab_dossiers).visibility = android.view.View.GONE
        }
        val phone = intent.getStringExtra("callPhone").orEmpty()
        status(when {
            relanceOnly -> "Les devis envoyés, sans réponse."
            phone.isBlank() -> "Un mot retrouve le client, le dossier et le devis."
            else -> "Pour l'appel $phone"
        })
        load()
    }

    override fun onPause() {
        super.onPause()
        if (pendingCall != null) callLeft = true
    }

    override fun onResume() {
        super.onResume()
        val row = pendingCall ?: return
        if (!callLeft) return
        pendingCall = null
        callLeft = false
        askCallNote(row, called = true)
    }

    override fun finish() {
        val data = Intent()
        chosenClient?.let {
            data.putExtra("client", it.nom)
            data.putExtra("phone", it.telephone)
            data.putExtra("mail", it.email)
        }
        opened?.let { data.putExtra("dossier", it.title) }
        chosenDevis?.let { data.putExtra("devis", it.numero) }
        setResult(RESULT_OK, data)
        super.finish()
    }

    private fun search() {
        query = findViewById<TextView>(R.id.lookup_q).text.toString().trim()
        load()
    }

    private fun showTab(next: String) {
        tab = next
        paint()
    }

    private fun load() {
        val token = prefs.getString("token", "").orEmpty()
        val server = MainActivity.SERVER
        if (token.isBlank() || !Net.online(this)) {
            val reason = if (token.isBlank()) "Connectez-vous d'abord." else "Hors ligne. Le suivi a besoin du réseau."
            status(reason)
            findViewById<TextView>(R.id.lookup_empty).text = reason
            return
        }
        status("Chargement…")
        lifecycleScope.launch {
            try {
                val pack = withContext(Dispatchers.IO) {
                    val api = Api(server, token)
                    api.suivi(query, projectId) to api.clients()
                }
                val suivi = pack.first
                opened = suivi.dossier
                if (projectId.isNotBlank() && opened == null) projectId = ""
                dossiers = suivi.dossiers
                devis = suivi.devis
                clients = pack.second.filter { matches(it, query) }.take(40)
                paint()
                status(when {
                    relanceOnly -> relanceStatus()
                    query.isBlank() -> "Dossiers, devis et clients."
                    else -> "Résultats pour « $query »."
                })
            } catch (error: Exception) {
                status(error.message ?: "Suivi indisponible.")
            }
        }
    }

    private fun paint() {
        val selected = when (tab) {
            "clients" -> chosenClient?.id.orEmpty()
            "devis" -> chosenDevis?.id.orEmpty()
            else -> projectId
        }
        val rows = when (tab) {
            "clients" -> clients.map { clientRow(it) }
            "devis" -> visibleDevis().map { devisRow(it) }
            else -> dossiers.map { dossierRow(it) }
        }
        adapter.submit(rows, selected)
        val empty = findViewById<TextView>(R.id.lookup_empty)
        empty.text = when (tab) {
            "clients" -> "Aucun client pour cette recherche."
            "devis" -> if (relanceOnly) "Aucun devis sans réponse." else if (projectId.isBlank()) "Aucun devis pour cette recherche." else "Aucun devis pour ce dossier."
            else -> "Aucun dossier pour cette recherche."
        }
        findViewById<MaterialButton>(R.id.tab_clients).text = "Clients (${clients.size})"
        findViewById<MaterialButton>(R.id.tab_dossiers).text = "Dossiers (${dossiers.size})"
        findViewById<MaterialButton>(R.id.tab_devis).text = "Devis (${visibleDevis().size})"
        tint(R.id.tab_clients, tab == "clients")
        tint(R.id.tab_dossiers, tab == "dossiers")
        tint(R.id.tab_devis, tab == "devis")
        val scope = listOf(
            chosenClient?.nom?.let { "Client $it" }.orEmpty(),
            opened?.let { "Projet ${it.title}" }.orEmpty(),
            chosenDevis?.numero?.let { "Devis $it" }.orEmpty()
        ).filter { it.isNotBlank() }
        findViewById<TextView>(R.id.lookup_scope).text = when {
            relanceOnly && chosenDevis == null -> "Chaque ligne est un devis envoyé, sans réponse."
            scope.isEmpty() -> "Choisissez un client, un dossier ou un devis."
            else -> scope.joinToString(" · ")
        }
        findViewById<MaterialButton>(R.id.lookup_clear).visibility =
            if (opened == null) android.view.View.GONE else android.view.View.VISIBLE
    }

    private fun tint(id: Int, on: Boolean) {
        val button = findViewById<MaterialButton>(id)
        button.backgroundTintList = ColorStateList.valueOf(if (on) 0xFF0F6E76.toInt() else 0xFFFFFFFF.toInt())
        button.setTextColor(if (on) 0xFFFFFFFF.toInt() else 0xFF10233A.toInt())
    }

    private fun onPick(position: Int) {
        when (tab) {
            "clients" -> clients.getOrNull(position)?.let { pickClient(it) }
            "devis" -> visibleDevis().getOrNull(position)?.let { pickDevis(it) }
            else -> dossiers.getOrNull(position)?.let { pickDossier(it) }
        }
    }

    private fun pickClient(client: Api.ClientRow) {
        chosenClient = client
        query = client.nom
        findViewById<TextView>(R.id.lookup_q).text = client.nom
        paint()
        if (callKey.isBlank()) {
            load()
            return
        }
        val same = callClient.isNotBlank() && fold(callClient) == fold(client.nom)
        if (same && opened == null) {
            load()
            return
        }
        val dossier = opened?.title.orEmpty()
        val message = if (dossier.isBlank()) {
            "Associer l'appel à ${client.nom} ?"
        } else {
            "Associer l'appel à ${client.nom}, dossier $dossier ?"
        }
        AlertDialog.Builder(this)
            .setTitle(client.nom)
            .setMessage(message)
            .setPositiveButton("Associer") { _, _ ->
                linkCall(client)
                load()
            }
            .setNegativeButton("Voir seulement") { _, _ -> load() }
            .show()
    }

    private fun linkCall(client: Api.ClientRow) {
        Outbox.enqueueAttach(this, callKey, callId, client.id, "", "", opened?.id.orEmpty())
        callClient = client.nom
        val next = Accounts.loadCalls(this).map { row ->
            if (Phone.key(row.telephone, row.at) == callKey) {
                row.copy(clientNom = client.nom, dossiers = opened?.title.orEmpty().ifBlank { row.dossiers })
            } else {
                row
            }
        }
        Accounts.saveCalls(this, next)
        status("Appel associé à ${client.nom}.")
    }

    private fun pickDossier(dossier: Api.DossierRow) {
        val closing = projectId == dossier.id
        projectId = if (closing) "" else dossier.id
        opened = if (closing) null else dossier
        if (!closing) chosenDevis = null
        tab = if (closing) "dossiers" else "devis"
        load()
    }

    private fun pickDevis(row: Api.DevisRow) {
        if (relanceOnly && row.statut.equals("envoye", ignoreCase = true)) {
            askRelance(row)
            return
        }
        chosenDevis = row
        paint()
        val waiting = row.statut.equals("envoye", ignoreCase = true)
        val achats = if (row.fournisseurs.isEmpty()) {
            "Commande fournisseur : —"
        } else {
            row.fournisseurs.joinToString("\n") { "Commande FRS ${it.numero} · ${achat(it.statut)}" }
        }
        val lines = listOf(
            row.objet,
            "Réf. client : ${row.reference.ifBlank { row.client }.ifBlank { "—" }}",
            "Commande client : ${row.commandeNumero.ifBlank { "—" }}${commande(row.commandeStatut)}",
            achats,
            statut(row.statut),
            if (waiting) "Envoyé, sans réponse. Que fait-on ?" else ""
        ).filter { it.isNotBlank() }
        AlertDialog.Builder(this)
            .setTitle(row.numero)
            .setMessage(if (lines.isEmpty()) "Devis sélectionné." else lines.joinToString("\n"))
            .setPositiveButton("Choisir", null)
            .show()
    }

    private fun clientRow(row: Api.ClientRow): LookupAdapter.Row {
        val kind = when (row.type) {
            "client" -> "Client"
            "fournisseur" -> "Fournisseur"
            else -> "Prospect"
        }
        val detail = listOf(row.contact, row.ville).filter { it.isNotBlank() }.joinToString(" · ")
        return LookupAdapter.Row(row.id, row.nom.ifBlank { "Entreprise" }, detail, kind)
    }

    private fun dossierRow(row: Api.DossierRow): LookupAdapter.Row {
        val open = projectId.isNotBlank() && projectId == row.id
        val detail = listOf(row.reference, if (row.status == "closed") "Clos" else "Ouvert")
            .filter { it.isNotBlank() }
            .joinToString(" · ")
        return LookupAdapter.Row(row.id, row.title, detail, if (open) "Ouvert" else "Dossier")
    }

    private fun visibleDevis(): List<Api.DevisRow> {
        if (!relanceOnly) return devis
        return devis.filter { it.statut.equals("envoye", ignoreCase = true) }
            .sortedByDescending { Delay.days(it.envoyeAt) ?: -1L }
    }

    private fun relanceStatus(): String {
        val waiting = visibleDevis()
        if (waiting.isEmpty()) return "Aucun devis sans réponse."
        val oldest = waiting.mapNotNull { Delay.days(it.envoyeAt) }.maxOrNull()
        val count = if (waiting.size == 1) "1 devis" else "${waiting.size} devis"
        val since = if (oldest == null) "" else ", le plus ancien depuis ${Delay.span(oldest)}"
        return "$count sans réponse$since."
    }

    private fun devisRow(row: Api.DevisRow): LookupAdapter.Row {
        if (relanceOnly) {
            val who = row.client.ifBlank { "Client" }
            val sent = Delay.line(row.envoyeAt).ifBlank { "Envoyé, sans réponse" }
            val detail = listOf(row.numero, row.objet, sent).filter { it.isNotBlank() }.joinToString(" · ")
            return LookupAdapter.Row(row.id, who, detail, Delay.badge(row.envoyeAt).ifBlank { "Devis" })
        }
        val title = listOf(row.numero, row.objet).filter { it.isNotBlank() }.joinToString(" — ")
        val detail = listOf(row.client, statut(row.statut)).filter { it.isNotBlank() }.joinToString(" · ")
        val mark = when {
            row.statut.equals("envoye", ignoreCase = true) -> "Que fait-on ?"
            row.enCours -> "En cours"
            else -> "Devis"
        }
        return LookupAdapter.Row(row.id, title, detail, mark)
    }

    private fun matches(row: Api.ClientRow, raw: String): Boolean {
        val q = fold(raw)
        if (q.isBlank()) return true
        return fold(listOf(row.nom, row.ville, row.contact, row.type).joinToString(" ")).contains(q)
    }

    private fun fold(value: String): String {
        val plain = Normalizer.normalize(value, Normalizer.Form.NFD).replace("\\p{M}+".toRegex(), "")
        return plain.lowercase()
    }

    private fun statut(code: String): String {
        return when (code.lowercase()) {
            "brouillon" -> "Brouillon"
            "envoye" -> "Envoyé"
            "accepte" -> "Accepté"
            "refuse" -> "Refusé"
            "expire" -> "Expiré"
            else -> code
        }
    }

    private fun commande(code: String): String {
        if (code.isBlank()) return ""
        val label = when (code.lowercase()) {
            "validee_client" -> "Validée client"
            "a_valider_gdri" -> "À valider GDRI"
            "validee_gdri" -> "Validée GDRI"
            "prestation_en_cours" -> "Prestation en cours"
            "achats_en_cours" -> "Achats en cours"
            "attente_livraison_frs" -> "Attente livraison frs"
            "a_livrer" -> "À livrer"
            "livree" -> "Livrée"
            "a_facturer" -> "À facturer"
            "facturee" -> "Facturée"
            "facturee_partiellement" -> "Facturée partiellement"
            "annulee" -> "Annulée"
            else -> code
        }
        return " · $label"
    }

    private fun askRelance(row: Api.DevisRow) {
        val sent = Delay.line(row.envoyeAt).ifBlank { "Envoyé, sans réponse." }
        val about = listOf(row.numero, row.objet, sent).filter { it.isNotBlank() }.joinToString("\n")
        AlertDialog.Builder(this)
            .setTitle(row.client.ifBlank { row.numero })
            .setMessage(about)
            .setPositiveButton("Créer un échange") { _, _ -> askEchange(row) }
            .setNeutralButton("Changer l'état") { _, _ -> askEtat(row) }
            .setNegativeButton("Fermer", null)
            .show()
    }

    private fun askEchange(row: Api.DevisRow) {
        val box = LinearLayout(this)
        box.orientation = LinearLayout.VERTICAL
        box.setPadding(48, 12, 48, 0)
        val dialog = AlertDialog.Builder(this)
            .setTitle("Échange · ${row.numero}")
            .setView(box)
            .setNegativeButton("Fermer", null)
            .create()
        fun add(label: String, action: () -> Unit) {
            val button = MaterialButton(this)
            button.text = label
            button.setOnClickListener {
                dialog.dismiss()
                action()
            }
            box.addView(button)
        }
        if (Phone.digits(row.telephone).isNotBlank()) {
            add("Appeler ${row.telephone}") { beginCall(row) }
            add("SMS ${row.telephone}") {
                if (openPhone(row.telephone, false)) logExchange(row, "sms", "", "SMS lancé.")
            }
        }
        if (row.email.isNotBlank()) add(row.email) { askMail(row) }
        if (box.childCount == 0) {
            status("Aucun téléphone ni mail sur ce devis.")
            return
        }
        dialog.show()
    }

    private fun askEtat(row: Api.DevisRow) {
        AlertDialog.Builder(this)
            .setTitle("État · ${row.numero}")
            .setMessage("${row.client.ifBlank { "Ce devis" }} est envoyé, sans réponse.")
            .setPositiveButton("Accepté") { _, _ -> askAccept(row) }
            .setNeutralButton("Refusé") { _, _ -> askRefuse(row) }
            .setNegativeButton("Retour", null)
            .show()
    }

    private fun beginCall(row: Api.DevisRow) {
        if (Phone.digits(row.telephone).isBlank()) {
            askCallNote(row, called = false)
            return
        }
        pendingCall = row
        callLeft = false
        openPhone(row.telephone, true)
    }

    private fun askCallNote(row: Api.DevisRow, called: Boolean) {
        val input = EditText(this)
        input.hint = "Note de l'échange"
        input.minLines = 3
        input.setPadding(48, 24, 48, 8)
        noteField = input
        val voice = MaterialButton(this)
        voice.text = "Dicter"
        voice.setOnClickListener { startDictate(input) }
        val box = LinearLayout(this)
        box.orientation = LinearLayout.VERTICAL
        box.addView(input)
        box.addView(voice)
        AlertDialog.Builder(this)
            .setTitle(if (called) "Après l'appel" else "Note")
            .setMessage(if (called) {
                "Notez l'échange, à l'écrit ou à la voix."
            } else {
                "Pas de numéro enregistré. Notez l'échange, à l'écrit ou à la voix."
            })
            .setView(box)
            .setPositiveButton("Enregistrer") { _, _ ->
                val text = input.text.toString().trim()
                if (text.isBlank()) status("Écrivez ou dictez la note.")
                else logExchange(row, "tel", text, "Note enregistrée.")
            }
            .setNegativeButton("Passer", null)
            .show()
    }

    private fun askMail(row: Api.DevisRow) {
        if (row.email.isBlank()) {
            status("Pas d'adresse mail pour ce devis.")
            return
        }
        val token = prefs.getString("token", "").orEmpty()
        status("Préparation du mail…")
        lifecycleScope.launch {
            try {
                val draft = withContext(Dispatchers.IO) {
                    Api(MainActivity.SERVER, token).devisMailPreview(row.id)
                }
                showMail(row, draft)
            } catch (error: Exception) {
                status(error.message ?: "Aperçu indisponible.")
            }
        }
    }

    private fun showMail(row: Api.DevisRow, draft: Api.MailDraft) {
        mailRow = row
        findViewById<TextView>(R.id.mail_to).text = "À ${draft.to.ifBlank { row.email }}"
        findViewById<EditText>(R.id.mail_subject).setText(draft.sujet.ifBlank { "Devis ${row.numero}" })
        findViewById<EditText>(R.id.mail_body).setText(draft.texte)
        noteField = findViewById(R.id.mail_body)
        findViewById<View>(R.id.mail_screen).visibility = android.view.View.VISIBLE
        status("Modifiez le mail, puis envoyez.")
    }

    private fun mailOpen(): Boolean {
        return findViewById<View>(R.id.mail_screen).visibility == android.view.View.VISIBLE
    }

    private fun hideMail() {
        mailRow = null
        findViewById<View>(R.id.mail_screen).visibility = android.view.View.GONE
    }

    private fun sendShownMail() {
        val row = mailRow ?: return
        val sujet = findViewById<EditText>(R.id.mail_subject).text.toString().trim()
        val texte = findViewById<EditText>(R.id.mail_body).text.toString().trim()
        if (texte.isBlank()) {
            status("Le mail est vide.")
            return
        }
        val token = prefs.getString("token", "").orEmpty()
        status("Envoi…")
        lifecycleScope.launch {
            val note = withContext(Dispatchers.IO) {
                try {
                    Api(MainActivity.SERVER, token).devisEchange(row.id, "mail", texte, sujet)
                    "Mail envoyé."
                } catch (error: Exception) {
                    error.message ?: "Mail non envoyé."
                }
            }
            status(note)
            if (note == "Mail envoyé.") hideMail()
        }
    }

    private fun startDictate(field: EditText) {
        noteField = field
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.FRENCH.toLanguageTag())
        dictate.launch(intent)
    }

    private fun logExchange(row: Api.DevisRow, canal: String, texte: String, done: String, sujet: String = "") {
        val token = prefs.getString("token", "").orEmpty()
        status("Enregistrement…")
        lifecycleScope.launch {
            val note = withContext(Dispatchers.IO) {
                try {
                    Api(MainActivity.SERVER, token).devisEchange(row.id, canal, texte, sujet)
                    done
                } catch (error: Exception) {
                    error.message ?: "L'échange n'a pas été noté."
                }
            }
            status(note)
        }
    }

    private fun openPhone(number: String, call: Boolean): Boolean {
        val digits = Phone.digits(number)
        if (digits.isBlank()) {
            status(if (call) "Pas de numéro pour appeler." else "Pas de numéro pour le SMS.")
            return false
        }
        if (call && ContextCompat.checkSelfPermission(this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED) {
            startActivity(Intent(Intent.ACTION_CALL, Uri.parse("tel:$digits")))
        } else if (call) {
            startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$digits")))
        } else {
            startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$digits")))
        }
        return true
    }

    private fun askAccept(row: Api.DevisRow) {
        val input = EditText(this)
        input.hint = "N° de bon de commande"
        input.setPadding(48, 32, 48, 16)
        AlertDialog.Builder(this)
            .setTitle("Accepter ${row.numero}")
            .setMessage("Indiquez le bon de commande du client, ou « Sans bon » s'il n'en a pas.")
            .setView(input)
            .setPositiveButton("Accepter") { _, _ ->
                val reference = input.text.toString().trim()
                if (reference.isBlank()) status("Indiquez le bon, ou choisissez Sans bon.")
                else postEtat(row, "accepte", reference, false)
            }
            .setNeutralButton("Sans bon") { _, _ -> postEtat(row, "accepte", "", true) }
            .setNegativeButton("Annuler", null)
            .show()
    }

    private fun askRefuse(row: Api.DevisRow) {
        AlertDialog.Builder(this)
            .setTitle("Refuser ${row.numero}")
            .setMessage("${row.client.ifBlank { "Ce devis" }} passe en refusé.")
            .setPositiveButton("Refuser") { _, _ -> postEtat(row, "refuse", "", false) }
            .setNegativeButton("Annuler", null)
            .show()
    }

    private fun postEtat(row: Api.DevisRow, statut: String, reference: String, sansBon: Boolean) {
        val token = prefs.getString("token", "").orEmpty()
        status("Mise à jour…")
        lifecycleScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    Api(MainActivity.SERVER, token).devisEtat(row.id, statut, reference, sansBon)
                }
                status(if (statut == "accepte") "${row.numero} accepté." else "${row.numero} refusé.")
                load()
            } catch (error: Exception) {
                status(error.message ?: "Statut non changé.")
            }
        }
    }

    private fun achat(code: String): String {
        return when (code.lowercase()) {
            "brouillon" -> "Brouillon"
            "envoyee" -> "Envoyée"
            "confirmee" -> "Confirmée"
            "partiellement_recue" -> "Partiellement reçue"
            "recue" -> "Reçue"
            "annulee" -> "Annulée"
            "" -> "—"
            else -> code
        }
    }

    private fun status(text: String) {
        findViewById<TextView>(R.id.lookup_status).text = text
    }
}
