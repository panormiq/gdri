package fr.gdrinnovation.relation

import android.Manifest
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.CallLog
import android.speech.RecognizerIntent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.Spinner
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.google.android.material.button.MaterialButton
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Calendar
import java.util.Locale
class MainActivity : AppCompatActivity() {
    private val prefs by lazy { getSharedPreferences("relation", MODE_PRIVATE) }
    private val adapter by lazy { CallAdapter(this) }
    private val textAdapter by lazy { LineAdapter(this) }
    private val bienAdapter by lazy { LineAdapter(this) }
    private var biens: List<Api.BienRow> = emptyList()
    private var selectedBien = ""
    private var bienContactId = ""
    private var offeredEchange = ""
    private val closeBien = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
            hideBien()
        }
    }
    private val exchangeAdapter by lazy { LineAdapter(this) }
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private var emailField: EditText? = null
    private var passwordField: EditText? = null
    private var accountDialog: AlertDialog? = null

    companion object {
        val SERVER: String = BuildConfig.SERVER
        @Volatile var onScreen = false
    }

    private var rows: List<Api.CallRow> = emptyList()
    private var texts: List<TextRow> = emptyList()
    private var lastAlertAt = 0L
    private var selectedKey = ""
    private var selectedText = ""
    private var screen = "journal"
    private var callsOpen = false
    private var pickedName = ""
    private var pickedPhone = ""
    private var pickedMail = ""
    private var pickedDossier = ""
    private var dossierCount = -1
    private var polling = false
    private var lastSync = 0L

    private data class TextRow(val key: String, val address: String, val body: String, val at: Long)

    private val askJournal = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        readCalls()
        readTexts()
        if (Accounts.isActive(this)) watchCalls()
    }

    private val askWatch = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        if (canWatch()) CallWatchService.start(this) else status("Autorisez les appels et les notifications pour le suivi.")
    }

    private val picked = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val data = result.data ?: return@registerForActivityResult
        val parts = listOf(
            data.getStringExtra("client").orEmpty().let { if (it.isBlank()) "" else "Client $it" },
            data.getStringExtra("dossier").orEmpty().let { if (it.isBlank()) "" else "Dossier $it" },
            data.getStringExtra("devis").orEmpty().let { if (it.isBlank()) "" else "Devis $it" }
        ).filter { it.isNotBlank() }
        if (parts.isNotEmpty()) status(parts.joinToString(" · "))
        val devis = data.getStringExtra("devis").orEmpty()
        val note = findViewById<EditText>(R.id.note)
        if (devis.isNotBlank() && note.text.isNullOrBlank()) note.setText("Devis $devis")
        val client = data.getStringExtra("client").orEmpty()
        val dossier = data.getStringExtra("dossier").orEmpty()
        if (client.isNotBlank() || dossier.isNotBlank()) {
            pickedName = client.ifBlank { dossier }
            pickedDossier = dossier
            pickedPhone = data.getStringExtra("phone").orEmpty().ifBlank {
                rows.firstOrNull { it.clientNom.equals(client, ignoreCase = true) }?.telephone.orEmpty()
            }
            pickedMail = data.getStringExtra("mail").orEmpty()
            showScreen("relation")
            paintSelection()
        }
        show(Accounts.loadCalls(this))
    }

    private val dictate = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
        val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull().orEmpty()
        if (spoken.isNotBlank()) findViewById<EditText>(R.id.note).setText(spoken)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        findViewById<TextView>(R.id.title).text = "Relation ${BuildConfig.VERSION_NAME}"
        applySetup(intent)
        ensureServer()
        onBackPressedDispatcher.addCallback(this, closeBien)
        findViewById<View>(R.id.bien_back).setOnClickListener { hideBien() }
        val list = findViewById<ListView>(R.id.calls)
        list.adapter = bienAdapter
        list.emptyView = findViewById(R.id.empty)
        list.setOnItemClickListener { _, _, position, _ ->
            val row = biens.getOrNull(position) ?: return@setOnItemClickListener
            selectedBien = row.id
            paintBiens()
            openBien(row.id)
        }
        val textsList = findViewById<ListView>(R.id.texts)
        textsList.adapter = textAdapter
        textsList.emptyView = findViewById(R.id.texts_empty)
        textsList.setOnItemClickListener { _, _, position, _ ->
            val row = texts.getOrNull(position) ?: return@setOnItemClickListener
            selectedText = row.key
            selectedKey = ""
            show(rows)
            paintTexts()
            status(row.address.ifBlank { "Message" })
        }
        findViewById<ListView>(R.id.relation_exchanges).adapter = exchangeAdapter
        findViewById<View>(R.id.account).setOnClickListener { showAccount() }
        findViewById<View>(R.id.calls_toggle).setOnClickListener { loadBiens() }
        findViewById<View>(R.id.nav_journal).setOnClickListener {
            hideBien()
            showScreen("journal")
        }
        findViewById<View>(R.id.nav_relation).setOnClickListener {
            hideBien()
            showScreen("relation", true)
        }
        findViewById<View>(R.id.relation_contact).setOnClickListener { openLookup("clients") }
        findViewById<View>(R.id.relation_dossier).setOnClickListener { openLookup("dossiers") }
        findViewById<View>(R.id.action_call).setOnClickListener { placeCall(selectedPhone()) }
        findViewById<View>(R.id.action_sms).setOnClickListener { placeSms(selectedPhone()) }
        findViewById<View>(R.id.action_contact).setOnClickListener { addSelectedContact() }
        findViewById<View>(R.id.action_note).setOnClickListener { showNote() }
        findViewById<View>(R.id.action_paste).setOnClickListener { pasteMessage() }
        findViewById<View>(R.id.relation_call).setOnClickListener { placeCall(pickedPhone) }
        findViewById<View>(R.id.relation_mail).setOnClickListener { placeMail(pickedMail) }
        findViewById<View>(R.id.relation_sms).setOnClickListener { placeSms(pickedPhone) }
        findViewById<View>(R.id.sync).setOnClickListener { loadBiens() }
        findViewById<View>(R.id.echange).setOnClickListener { openEchange() }
        findViewById<View>(R.id.bien_echange).setOnClickListener { openEchange() }
        findViewById<View>(R.id.dictate).setOnClickListener { startDictate() }
        findViewById<View>(R.id.save).setOnClickListener { saveNote() }
        show(Accounts.loadCalls(this))
        refreshChrome()
        ensureJournalAccess(true)
        if (intent?.action == Intent.ACTION_SEND) shareIncoming(intent)
        if (Accounts.isActive(this) && canWatch()) watchCalls()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        applySetup(intent)
        refreshChrome()
        if (intent.action == Intent.ACTION_SEND) shareIncoming(intent)
    }

    override fun onResume() {
        super.onResume()
        polling = true
        onScreen = true
        CallWatchService.cancelProposal(this)
        CallWatchService.refresh = {
            show(Accounts.loadCalls(this))
            refreshChrome()
        }
        watchNetwork()
        pollProposal()
        syncQuiet()
        loadBiens()
        offerPendingEchange()
        AppUpdate.look(this)
    }

    override fun onPause() {
        polling = false
        onScreen = false
        CallWatchService.refresh = null
        val manager = getSystemService(ConnectivityManager::class.java)
        networkCallback?.let { runCatching { manager.unregisterNetworkCallback(it) } }
        networkCallback = null
        super.onPause()
    }

    private fun ensureServer() {
        prefs.edit().putString("server", SERVER).apply()
    }

    private fun applySetup(incoming: Intent?) {
        val data = incoming?.data ?: return
        if (data.scheme != "relation") return
        val entreprise = data.getQueryParameter("entreprise").orEmpty().trim()
        val edit = prefs.edit().putString("server", SERVER)
        if (entreprise.isNotBlank()) edit.putString("entreprise", entreprise)
        edit.apply()
        if (entreprise.isNotBlank()) status("Compte préparé pour $entreprise.")
    }

    private fun bindAccounts(root: View) {
        val saved = Accounts.saved(this)
        val spinner = root.findViewById<Spinner>(R.id.saved_accounts)
        val label = root.findViewById<TextView>(R.id.saved_label)
        if (saved.size < 2) {
            label.visibility = View.GONE
            spinner.visibility = View.GONE
            return
        }
        label.visibility = View.VISIBLE
        spinner.visibility = View.VISIBLE
        spinner.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, saved.map { it.email })
        val current = prefs.getString("email", "").orEmpty()
        val index = saved.indexOfFirst { it.email.equals(current, ignoreCase = true) }.coerceAtLeast(0)
        spinner.setSelection(index)
        spinner.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                val pair = saved.getOrNull(position) ?: return
                emailField?.setText(pair.email)
                passwordField?.setText(pair.password)
            }

            override fun onNothingSelected(parent: AdapterView<*>?) {}
        }
    }

    private fun refreshChrome() {
        val active = Accounts.isActive(this)
        val email = prefs.getString("email", "").orEmpty()
        val pending = Outbox.count(this)
        val online = Net.online(this)
        val mark = findViewById<TextView>(R.id.account_mark)
        val icon = findViewById<ImageView>(R.id.account_icon)
        if (active) {
            mark.visibility = View.VISIBLE
            icon.visibility = View.GONE
            mark.text = initials(email)
        } else {
            mark.visibility = View.GONE
            icon.visibility = View.VISIBLE
        }
        findViewById<View>(R.id.nav_relation).visibility = if (active) View.VISIBLE else View.GONE
        if (!active && screen == "relation") screen = "journal"
        showScreen(screen)
        val link = when {
            !active -> "Connectez-vous pour lier les échanges."
            !online && pending > 0 -> "$pending en attente"
            !online -> "Hors ligne"
            pending > 0 -> "Envoi…"
            else -> prefs.getString("entreprise", "").orEmpty().ifBlank { email }
        }
        if (findViewById<TextView>(R.id.status).text.isNullOrBlank()) status(link)
        findViewById<TextView>(R.id.calls_count).text = if (biens.isEmpty()) "" else biens.size.toString()
        if (!active) findViewById<TextView>(R.id.devis_alert).visibility = View.GONE
        if (active && online) loadAlerts()
        paintSelection()
    }

    private fun watchNetwork() {
        val manager = getSystemService(ConnectivityManager::class.java)
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                runOnUiThread { refreshChrome() }
                val caps = manager.getNetworkCapabilities(network)
                if (caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true) syncQuiet()
            }

            override fun onLost(network: Network) {
                runOnUiThread { refreshChrome() }
            }

            override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                runOnUiThread { refreshChrome() }
                if (caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)) syncQuiet()
            }
        }
        networkCallback = callback
        manager.registerNetworkCallback(
            NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(),
            callback
        )
    }

    private fun login() {
        val server = SERVER
        val email = emailField?.text?.toString()?.trim().orEmpty()
        val password = passwordField?.text?.toString().orEmpty()
        if (email.isBlank() || password.isBlank()) {
            status("Indiquez l'e-mail et le mot de passe.")
            return
        }
        prefs.edit().putString("server", server).apply()
        hideKeyboard()
        if (!Net.online(this)) {
            Accounts.remember(this, email, password)
            accountDialog?.dismiss()
            refreshChrome()
            watchCalls()
            status("Hors ligne. Identifiants gardés, envoi dès le retour du réseau.")
            return
        }
        lifecycleScope.launch {
            status("Connexion…")
            try {
                val signed = withContext(Dispatchers.IO) {
                    val api = Api(server, "")
                    val token = api.login(email, password)
                    token to api.entrepriseName
                }
                Accounts.remember(this@MainActivity, email, password)
                Accounts.saveSession(this@MainActivity, signed.first, signed.second)
                accountDialog?.dismiss()
                refreshChrome()
                watchCalls()
                AppUpdate.look(this@MainActivity)
                val entreprise = signed.second.ifBlank { prefs.getString("entreprise", "").orEmpty() }
                status(if (entreprise.isBlank()) "Connecté." else "Connecté — $entreprise")
                syncQuiet()
            } catch (error: Exception) {
                if (Net.isNetwork(error)) {
                    Accounts.remember(this@MainActivity, email, password)
                    accountDialog?.dismiss()
                    refreshChrome()
                    watchCalls()
                    status("Hors ligne. Identifiants gardés, envoi dès le retour du réseau.")
                } else {
                    Accounts.closeSession(this@MainActivity)
                    refreshChrome()
                    status(error.message ?: "Connexion impossible")
                }
            }
        }
    }

    private fun logout() {
        Accounts.closeSession(this)
        stopService(Intent(this, CallWatchService::class.java))
        accountDialog?.dismiss()
        pickedName = ""
        pickedPhone = ""
        pickedMail = ""
        pickedDossier = ""
        screen = "journal"
        dossierCount = -1
        refreshChrome()
        status("Déconnecté. Les identifiants restent enregistrés sur ce téléphone.")
    }

    private fun pollProposal() {
        if (!polling) return
        val token = prefs.getString("token", "").orEmpty()
        val server = SERVER
        if (token.isBlank()) {
            window.decorView.postDelayed({ pollProposal() }, 8000)
            return
        }
        lifecycleScope.launch {
            try {
                val proposal = withContext(Dispatchers.IO) { Api(server, token).nextProposal() }
                if (proposal != null && CallWatchService.remember(this@MainActivity, proposal.id)) {
                    withContext(Dispatchers.IO) {
                        try {
                            Api(server, token).consumeProposal(proposal.id)
                        } catch (_: Exception) {
                        }
                    }
                    askToCall(proposal)
                }
            } catch (_: Exception) {
            }
            if (polling) window.decorView.postDelayed({ pollProposal() }, 8000)
        }
    }

    private fun askToCall(proposal: Api.Proposal) {
        val who = proposal.nom.ifBlank { proposal.telephone }
        AlertDialog.Builder(this)
            .setTitle("Appeler")
            .setMessage("$who\n${proposal.telephone}")
            .setPositiveButton("Appeler") { _, _ ->
                val tel = Uri.parse("tel:${proposal.telephone}")
                val direct = Intent(Intent.ACTION_CALL, tel)
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED) {
                    startActivity(direct)
                } else {
                    startActivity(Intent(Intent.ACTION_DIAL, tel))
                }
            }
            .setNegativeButton("Refuser", null)
            .show()
    }

    private fun canWatch(): Boolean {
        val calls = ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CALL_LOG) == PackageManager.PERMISSION_GRANTED
        val book = ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED
        val place = ContextCompat.checkSelfPermission(this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED
        val phone = ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED
        val notes = Build.VERSION.SDK_INT < 33 ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        return calls && book && place && phone && notes
    }

    private fun watchCalls() {
        val needed = mutableListOf(
            Manifest.permission.READ_CALL_LOG,
            Manifest.permission.READ_CONTACTS,
            Manifest.permission.READ_PHONE_STATE,
            Manifest.permission.CALL_PHONE
        )
        if (Build.VERSION.SDK_INT >= 33) needed.add(Manifest.permission.POST_NOTIFICATIONS)
        val missing = needed.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) CallWatchService.start(this) else askWatch.launch(missing.toTypedArray())
    }

    private fun readCalls() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) return
        val calls = JSONArray()
        val fresh = ArrayList<Api.CallRow>()
        val since = System.currentTimeMillis() - 7L * 24 * 60 * 60 * 1000
        val cursor = try {
            contentResolver.query(
            CallLog.Calls.CONTENT_URI,
            arrayOf(CallLog.Calls.NUMBER, CallLog.Calls.DATE, CallLog.Calls.DURATION, CallLog.Calls.TYPE, CallLog.Calls.CACHED_NAME),
            "${CallLog.Calls.DATE} > ?",
            arrayOf(since.toString()),
            "${CallLog.Calls.DATE} DESC"
        )
        } catch (_: SecurityException) {
            null
        }
        cursor?.use {
            var count = 0
            while (it.moveToNext() && count < 30) {
                val number = it.getString(0) ?: ""
                if (Phone.digits(number).isBlank()) continue
                val at = Phone.canon(Instant.ofEpochMilli(it.getLong(1)).toString())
                val who = ContactBook.names(this, number, it.getString(4).orEmpty())
                calls.put(
                    JSONObject()
                        .put("number", number)
                        .put("at", at)
                        .put("durationSec", it.getInt(2))
                        .put("direction", if (it.getInt(3) == CallLog.Calls.OUTGOING_TYPE) "sortant" else "entrant")
                        .put("prenom", who.first)
                        .put("nom", who.second)
                )
                fresh.add(Api.CallRow("", at, number, "", "", "", "", false))
                count += 1
            }
        }
        if (calls.length() == 0) {
            status("Aucun appel sur les 7 derniers jours.")
            return
        }
        show(Accounts.mergeCalls(rows, fresh))
        if (Accounts.isActive(this)) {
            Outbox.enqueueImport(this, calls)
        }
    }

    private fun loadBiens() {
        val token = prefs.getString("token", "").orEmpty()
        if (!Accounts.isActive(this) || token.isBlank()) {
            biens = emptyList()
            paintBiens()
            findViewById<TextView>(R.id.empty).text = "Connectez-vous pour voir les biens."
            return
        }
        findViewById<TextView>(R.id.empty).text = "Aucun bien."
        lifecycleScope.launch {
            try {
                biens = withContext(Dispatchers.IO) { Api(SERVER, token).biens() }
                paintBiens()
            } catch (error: Exception) {
                status(error.message ?: "Biens indisponibles.")
            }
        }
    }

    private fun paintBiens() {
        bienAdapter.submit(
            biens.map { row ->
                val title = row.titre.ifBlank { row.adresse }.ifBlank { "Bien" }
                val meta = listOf(row.type, row.proprietaire, row.adresse, row.reference)
                    .filter { it.isNotBlank() && it != title }
                    .joinToString(" · ")
                LineAdapter.Line(row.id, title, meta)
            },
            selectedBien
        )
        findViewById<TextView>(R.id.calls_count).text = if (biens.isEmpty()) "" else biens.size.toString()
    }

    private fun openBien(id: String) {
        val token = prefs.getString("token", "").orEmpty()
        if (!Accounts.isActive(this) || token.isBlank()) {
            showAccount()
            return
        }
        val known = biens.firstOrNull { it.id == id }
        findViewById<View>(R.id.bien_screen).visibility = View.VISIBLE
        closeBien.isEnabled = true
        findViewById<TextView>(R.id.bien_title).text = known?.titre?.ifBlank { known.adresse }?.ifBlank { "Bien" } ?: "Bien"
        findViewById<TextView>(R.id.bien_meta).text = ""
        findViewById<TextView>(R.id.bien_etape).text = "…"
        findViewById<TextView>(R.id.bien_rdv).text = ""
        findViewById<LinearLayout>(R.id.bien_actions).removeAllViews()
        lifecycleScope.launch {
            try {
                val fiche = withContext(Dispatchers.IO) { Api(SERVER, token).bien(id) }
                if (selectedBien != id) return@launch
                paintBien(fiche)
            } catch (error: Exception) {
                findViewById<TextView>(R.id.bien_etape).text = error.message ?: "Bien indisponible."
            }
        }
    }

    private fun paintBien(fiche: Api.BienFiche) {
        bienContactId = fiche.contactId
        findViewById<TextView>(R.id.bien_title).text = fiche.titre
        findViewById<TextView>(R.id.bien_meta).text = fiche.meta
        findViewById<TextView>(R.id.bien_etape).text = fiche.etape
        findViewById<TextView>(R.id.bien_rdv).text = whenLabel(fiche.rendezVous)
        val box = findViewById<LinearLayout>(R.id.bien_actions)
        box.removeAllViews()
        fiche.actions.forEach { action ->
            if (action.hint.isNotBlank()) {
                val hint = TextView(this)
                hint.text = action.hint
                hint.setTextColor(0xFF627D98.toInt())
                hint.textSize = 13f
                val hintParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                )
                hintParams.topMargin = dp(4)
                hint.layoutParams = hintParams
                box.addView(hint)
            }
            val button = MaterialButton(this)
            button.text = action.label
            val params = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
            params.topMargin = dp(8)
            button.layoutParams = params
            button.setOnClickListener { runBienAction(action) }
            box.addView(button)
        }
    }

    private fun runBienAction(action: Api.BienAction) {
        when (action.kind) {
            "plan" -> planRendezVous()
            "devis" -> askDiagnostiqueurs(JSONObject(action.body))
            "sms", "demande" -> sendBien("dpe", JSONObject(action.body), action.kind == "sms")
            else -> sendBien("actions", JSONObject(action.body), false)
        }
    }

    private fun planRendezVous() {
        val now = Calendar.getInstance()
        DatePickerDialog(this, { _, year, month, day ->
            TimePickerDialog(this, { _, hour, minute ->
                val at = String.format(Locale.FRANCE, "%04d-%02d-%02dT%02d:%02d", year, month + 1, day, hour, minute)
                val body = JSONObject().put("code", "rendez-vous").put("at", at).put("contactId", bienContactId)
                sendBien("actions", body, false)
            }, now.get(Calendar.HOUR_OF_DAY), now.get(Calendar.MINUTE), true).show()
        }, now.get(Calendar.YEAR), now.get(Calendar.MONTH), now.get(Calendar.DAY_OF_MONTH)).show()
    }

    private fun askDiagnostiqueurs(body: JSONObject) {
        val token = prefs.getString("token", "").orEmpty()
        val id = selectedBien
        lifecycleScope.launch {
            try {
                val people = withContext(Dispatchers.IO) { Api(SERVER, token).diagnostiqueurs(id) }
                if (people.isEmpty()) {
                    status("Aucun diagnostiqueur.")
                    return@launch
                }
                val names = people.map { it.nom }.toTypedArray()
                val checked = BooleanArray(people.size)
                AlertDialog.Builder(this@MainActivity)
                    .setTitle("Diagnostiqueurs")
                    .setMultiChoiceItems(names, checked) { _, which, on -> checked[which] = on }
                    .setPositiveButton("Envoyer") { _, _ ->
                        val ids = JSONArray()
                        people.forEachIndexed { index, person -> if (checked[index]) ids.put(person.id) }
                        if (ids.length() == 0) {
                            status("Sélectionnez au moins un diagnostiqueur.")
                            return@setPositiveButton
                        }
                        body.put("cible", "devis").put("diagnostiqueurIds", ids)
                        sendBien("dpe", body, false)
                    }
                    .setNegativeButton("Annuler", null)
                    .show()
            } catch (error: Exception) {
                status(error.message ?: "Diagnostiqueurs indisponibles.")
            }
        }
    }

    private fun sendBien(path: String, body: JSONObject, sms: Boolean) {
        val token = prefs.getString("token", "").orEmpty()
        val id = selectedBien
        if (id.isBlank() || token.isBlank()) return
        status("Envoi…")
        lifecycleScope.launch {
            try {
                val data = withContext(Dispatchers.IO) { Api(SERVER, token).dossierPost(id, path, body) }
                if (sms) {
                    val text = data.optString("texte").ifBlank { data.optString("sujet") }
                    openSms(data.optString("telephone"), text)
                }
                status("C'est fait.")
                openBien(id)
            } catch (error: Exception) {
                status(error.message ?: "Action impossible.")
            }
        }
    }

    private fun openSms(number: String, text: String) {
        val digits = Phone.digits(number)
        if (digits.isBlank()) {
            status("Pas de numéro pour le texto.")
            return
        }
        startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$digits")).putExtra("sms_body", text))
    }

    private fun whenLabel(iso: String): String {
        if (iso.isBlank()) return "Pas encore de rendez-vous."
        return try {
            val date = OffsetDateTime.parse(iso).atZoneSameInstant(ZoneId.systemDefault())
            val text = DateTimeFormatter.ofPattern("EEEE d MMMM 'à' HH:mm", Locale.FRANCE).format(date)
            "Rendez-vous le $text."
        } catch (_: Exception) {
            "Rendez-vous le $iso."
        }
    }

    private fun hideBien() {
        findViewById<View>(R.id.bien_screen).visibility = View.GONE
        closeBien.isEnabled = false
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun loadAlerts() {
        val now = System.currentTimeMillis()
        if (now - lastAlertAt < 15000) return
        lastAlertAt = now
        val server = SERVER
        val token = prefs.getString("token", "").orEmpty()
        lifecycleScope.launch {
            val text = withContext(Dispatchers.IO) {
                try {
                    val waiting = Api(server, token).suivi("", "").devis
                        .filter { it.statut.equals("envoye", ignoreCase = true) }
                    when {
                        waiting.isEmpty() -> ""
                        waiting.size == 1 -> "Devis ${waiting[0].numero} envoyé, sans réponse. Que fait-on ?"
                        else -> "${waiting.size} devis envoyés, sans réponse. Que fait-on ?"
                    }
                } catch (_: Exception) {
                    ""
                }
            }
            val view = findViewById<TextView>(R.id.devis_alert)
            if (text.isBlank()) {
                view.visibility = View.GONE
            } else {
                view.visibility = View.VISIBLE
                view.text = text
                view.setOnClickListener { openRelance() }
            }
        }
    }

    private fun openRelance() {
        if (!Accounts.isActive(this)) {
            showAccount()
            return
        }
        val intent = Intent(this, LookupActivity::class.java)
        intent.putExtra("tab", "devis")
        intent.putExtra("relance", true)
        picked.launch(intent)
    }

    private fun openLookup(tab: String = "") {
        if (!Accounts.isActive(this)) {
            showAccount()
            return
        }
        val row = rows.firstOrNull { Phone.key(it.telephone, it.at) == selectedKey }
        val intent = Intent(this, LookupActivity::class.java)
        if (tab.isNotBlank()) intent.putExtra("tab", tab)
        intent.putExtra("q", row?.clientNom.orEmpty())
        intent.putExtra("callKey", if (row == null) "" else selectedKey)
        intent.putExtra("callId", row?.id.orEmpty())
        intent.putExtra("callClient", row?.clientNom.orEmpty())
        intent.putExtra("callPhone", row?.telephone.orEmpty())
        picked.launch(intent)
    }

    private fun askCompany(row: Api.CallRow) {
        if (!Net.online(this) || prefs.getString("token", "").orEmpty().isBlank()) {
            status("Hors ligne : indiquez l'entreprise, elle sera créée au retour du réseau.")
            newCompany(row)
            return
        }
        val server = SERVER
        val token = prefs.getString("token", "").orEmpty()
        work("Entreprises…") {
            val fiches = Api(server, token).fiches()
            withContext(Dispatchers.Main) { chooseCompany(row, fiches) }
            "Choisissez l'entreprise."
        }
    }

    private fun chooseCompany(row: Api.CallRow, fiches: List<Pair<String, String>>) {
        val labels = fiches.map { it.second.ifBlank { "Entreprise" } }.toMutableList()
        labels.add("Nouvelle entreprise")
        AlertDialog.Builder(this)
            .setTitle(row.telephone)
            .setItems(labels.toTypedArray()) { _, which ->
                if (which == fiches.size) newCompany(row) else linkExisting(row, fiches[which].first, labels[which])
            }
            .show()
    }

    private fun linkExisting(row: Api.CallRow, ficheId: String, label: String) {
        val key = Phone.key(row.telephone, row.at)
        Outbox.enqueueAttach(this, key, row.id, ficheId, "", "")
        show(rows.map { if (Phone.key(it.telephone, it.at) == key) it.copy(clientNom = label) else it })
        push("Contact ajouté à l'entreprise.")
    }

    private fun newCompany(row: Api.CallRow) {
        val name = EditText(this)
        name.hint = "Entreprise"
        val person = EditText(this)
        person.hint = "Nom du contact"
        val box = android.widget.LinearLayout(this)
        box.orientation = android.widget.LinearLayout.VERTICAL
        box.setPadding(48, 16, 48, 0)
        box.addView(name)
        box.addView(person)
        AlertDialog.Builder(this)
            .setTitle(row.telephone)
            .setView(box)
            .setPositiveButton("Créer") { _, _ ->
                val key = Phone.key(row.telephone, row.at)
                val company = name.text.toString().trim()
                val contact = person.text.toString().trim()
                if (company.isBlank()) {
                    status("Indiquez l'entreprise.")
                    return@setPositiveButton
                }
                Outbox.enqueueAttach(this, key, row.id, "", company, contact)
                show(rows.map {
                    if (Phone.key(it.telephone, it.at) == key) it.copy(clientNom = company, contactNom = contact) else it
                })
                push("Entreprise et contact créés.")
            }
            .setNegativeButton("Annuler", null)
            .show()
    }

    private fun openEchange() {
        if (!Accounts.isActive(this)) {
            showAccount()
            return
        }
        val token = prefs.getString("token", "").orEmpty()
        lifecycleScope.launch {
            val history = try {
                withContext(Dispatchers.IO) { Api(SERVER, token).calls() }
            } catch (_: Exception) {
                rows
            }
            val source = if (history.isEmpty()) rows else history
            val list = source.filter { !it.ordinateur }.take(20)
            if (list.isEmpty()) {
                status(if (source.isEmpty()) "Aucun numéro dans l'historique." else "Déjà traité sur l'ordinateur.")
                return@launch
            }
            val labels = list.map { callLabel(it) }.toTypedArray()
            AlertDialog.Builder(this@MainActivity)
                .setTitle("Choisir le numéro")
                .setItems(labels) { _, which -> beginEchange(list[which]) }
                .setNegativeButton("Annuler", null)
                .show()
        }
    }

    private fun callLabel(row: Api.CallRow): String {
        val who = row.clientNom.ifBlank { row.contactNom }
        val whenText = try {
            OffsetDateTime.parse(Phone.canon(row.at))
                .atZoneSameInstant(ZoneId.systemDefault())
                .format(DateTimeFormatter.ofPattern("d MMM HH:mm", Locale.FRANCE))
        } catch (_: Exception) {
            ""
        }
        return listOf(row.telephone, who, whenText).filter { it.isNotBlank() }.joinToString(" · ")
    }

    private fun offerPendingEchange() {
        if (!Accounts.isActive(this)) return
        if (findViewById<View>(R.id.note_box).visibility == View.VISIBLE) return
        val token = prefs.getString("token", "").orEmpty()
        if (token.isBlank()) return
        lifecycleScope.launch {
            val row = try {
                withContext(Dispatchers.IO) { Api(SERVER, token).calls() }.firstOrNull()
            } catch (_: Exception) {
                null
            } ?: return@launch
            if (row.ordinateur || row.noted || row.id.isBlank() || row.id == offeredEchange) return@launch
            if (row.direction == "sortant") return@launch
            val at = try {
                OffsetDateTime.parse(Phone.canon(row.at)).toInstant().toEpochMilli()
            } catch (_: Exception) {
                return@launch
            }
            if (System.currentTimeMillis() - at > 10 * 60 * 1000) return@launch
            offeredEchange = row.id
            beginEchange(row)
        }
    }

    private fun beginEchange(row: Api.CallRow) {
        val key = Phone.key(row.telephone, row.at)
        selectedKey = key
        if (rows.none { Phone.key(it.telephone, it.at) == key }) rows = listOf(row) + rows
        hideBien()
        findViewById<EditText>(R.id.note).setText("")
        findViewById<View>(R.id.note_box).visibility = View.VISIBLE
        status("Note pour ${row.telephone}")
        if (row.clientNom.isBlank() && row.contactNom.isBlank()) {
            AlertDialog.Builder(this)
                .setTitle(row.telephone.ifBlank { "Contact inconnu" })
                .setMessage("Ce numéro n'est pas encore un contact.")
                .setPositiveButton("Créer un contact") { _, _ -> askCompany(row) }
                .setNegativeButton("Noter seulement", null)
                .show()
        }
    }

    private fun startDictate() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.FRENCH.toLanguageTag())
        dictate.launch(intent)
    }

    private fun saveNote() {
        val row = rows.firstOrNull { Phone.key(it.telephone, it.at) == selectedKey }
        if (row == null) {
            status("Choisissez un appel.")
            return
        }
        val text = findViewById<EditText>(R.id.note).text.toString().trim()
        if (text.isBlank()) {
            status("Écrivez une note.")
            return
        }
        val key = Phone.key(row.telephone, row.at)
        Outbox.enqueueNote(this, key, row.id, text)
        findViewById<EditText>(R.id.note).setText("")
        show(rows.map { if (Phone.key(it.telephone, it.at) == key) it.copy(noted = true) else it })
        push("Note enregistrée dans le journal du contact.")
    }

    private fun shareIncoming(incoming: Intent) {
        val text = incoming.getStringExtra(Intent.EXTRA_TEXT).orEmpty().trim()
        if (text.isBlank()) return
        if (!Accounts.isActive(this)) {
            status("Connectez-vous, puis partagez de nouveau le message.")
            return
        }
        val canal = if (text.contains("@")) "mail" else "sms"
        Outbox.enqueueShare(this, canal, text, "")
        push("Message ajouté au journal si le contact est déjà connu.")
    }

    private fun pasteMessage() {
        val clip = getSystemService(ClipboardManager::class.java)
        val text = clip?.primaryClip?.takeIf { it.itemCount > 0 }
            ?.getItemAt(0)?.coerceToText(this)?.toString()?.trim().orEmpty()
        if (text.isBlank()) {
            status("Copiez le texto, puis appuyez sur Coller.")
            return
        }
        if (!Accounts.isActive(this)) {
            status("Connectez-vous pour ranger le message.")
            showAccount()
            return
        }
        val phone = selectedPhone().ifBlank {
            Regex("""(?:\+33|0)[1-9](?:[\s.]?\d{2}){4}""").find(text)?.value.orEmpty()
        }
        if (Phone.digits(phone).isBlank()) {
            status("Choisissez l'appel du contact, puis collez le texto.")
            return
        }
        Outbox.enqueueShare(this, "sms", text, "", phone)
        val row = TextRow("paste|${System.currentTimeMillis()}", phone, text, System.currentTimeMillis())
        texts = listOf(row) + texts
        selectedText = row.key
        paintTexts()
        push("Texto collé sur le contact.")
    }

    private fun show(items: List<Api.CallRow>) {
        rows = items
        Accounts.saveCalls(this, items)
        adapter.submit(items, selectedKey, Outbox.pendingKeys(this))
        paintSelection()
    }

    private fun summary(row: Api.CallRow): String {
        val who = if (row.clientNom.isBlank()) "À associer" else row.clientNom
        val extra = listOf(row.contactNom, row.devis, row.dossiers).filter { it.isNotBlank() }.joinToString(" · ")
        return "${row.telephone} — $who${if (extra.isBlank()) "" else " — $extra"}"
    }

    private fun syncQuiet() {
        if (!Accounts.isActive(this)) return
        if (!Net.online(this)) {
            refreshChrome()
            return
        }
        val now = System.currentTimeMillis()
        if (Outbox.count(this) == 0 && now - lastSync < 8000) return
        lastSync = now
        lifecycleScope.launch {
            val before = Outbox.count(this@MainActivity)
            val result = withContext(Dispatchers.IO) { Outbox.flush(this@MainActivity, true) }
            if (result.rows != null) show(result.rows)
            refreshChrome()
            when {
                !Accounts.isActive(this@MainActivity) && result.message.isNotBlank() -> status(result.message)
                before > 0 && Outbox.count(this@MainActivity) == 0 && result.sent -> status("Données envoyées.")
            }
        }
    }

    private fun push(success: String) {
        refreshChrome()
        lifecycleScope.launch {
            val result = withContext(Dispatchers.IO) { Outbox.flush(this@MainActivity, true) }
            if (result.rows != null) show(result.rows)
            refreshChrome()
            status(if (result.sent && Outbox.count(this@MainActivity) == 0) success else result.message)
        }
    }

    private fun work(pending: String, block: suspend () -> String) {
        status(pending)
        lifecycleScope.launch {
            try {
                val message = withContext(Dispatchers.IO) { block() }
                status(message)
            } catch (error: Exception) {
                status(error.message ?: "Erreur")
            }
        }
    }

    private fun showAccount() {
        val root = layoutInflater.inflate(R.layout.dialog_login, null)
        emailField = root.findViewById(R.id.email)
        passwordField = root.findViewById(R.id.password)
        emailField?.setText(prefs.getString("email", ""))
        passwordField?.setText(prefs.getString("password", ""))
        passwordField?.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                login()
                true
            } else {
                false
            }
        }
        root.findViewById<View>(R.id.login).setOnClickListener { login() }
        val leave = root.findViewById<View>(R.id.logout)
        leave.visibility = if (Accounts.isActive(this)) View.VISIBLE else View.GONE
        leave.setOnClickListener { logout() }
        bindAccounts(root)
        accountDialog = AlertDialog.Builder(this)
            .setTitle(if (Accounts.isActive(this)) "Compte" else "Connexion")
            .setView(root)
            .setNegativeButton("Fermer", null)
            .create()
        accountDialog?.show()
    }

    private fun showScreen(next: String, load: Boolean = false) {
        val target = if (next == "relation" && !Accounts.isActive(this)) {
            showAccount()
            "journal"
        } else {
            next
        }
        screen = target
        findViewById<View>(R.id.screen_journal).visibility = if (target == "journal") View.VISIBLE else View.GONE
        findViewById<View>(R.id.screen_relation).visibility = if (target == "relation") View.VISIBLE else View.GONE
        findViewById<TextView>(R.id.nav_journal).setTextColor(if (target == "journal") 0xFF0F6E76.toInt() else 0xFF627D98.toInt())
        findViewById<TextView>(R.id.nav_relation).setTextColor(if (target == "relation") 0xFF0F6E76.toInt() else 0xFF627D98.toInt())
        if (target != "relation") return
        val dossier = findViewById<View>(R.id.relation_dossier)
        dossier.visibility = if (dossierCount == 0) View.GONE else View.VISIBLE
        if (load && dossierCount < 0) loadRelationHome()
    }

    private fun toggleCalls() {
        callsOpen = !callsOpen
        findViewById<View>(R.id.calls_panel).visibility = if (callsOpen) View.VISIBLE else View.GONE
        findViewById<TextView>(R.id.calls_chevron).text = if (callsOpen) "▾" else "▸"
    }

    private fun ensureJournalAccess(force: Boolean) {
        val needed = mutableListOf<String>()
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.READ_CALL_LOG)
        }
        if (needed.isNotEmpty()) {
            if (force) askJournal.launch(needed.toTypedArray())
            return
        }
        readCalls()
        readTexts()
    }

    private fun readTexts() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
            texts = emptyList()
            paintTexts()
            return
        }
        val fresh = ArrayList<TextRow>()
        val cursor = try {
            contentResolver.query(Uri.parse("content://sms"), arrayOf("address", "body", "date"), null, null, "date DESC")
        } catch (_: SecurityException) {
            null
        }
        cursor?.use {
            val address = it.getColumnIndex("address")
            val body = it.getColumnIndex("body")
            val date = it.getColumnIndex("date")
            var count = 0
            while (it.moveToNext() && count < 30) {
                val who = if (address >= 0) it.getString(address).orEmpty() else ""
                val text = if (body >= 0) it.getString(body).orEmpty() else ""
                val at = if (date >= 0) it.getLong(date) else 0L
                if (who.isBlank() && text.isBlank()) continue
                fresh.add(TextRow("$who|$at", who, text, at))
                count += 1
            }
        }
        texts = fresh
        paintTexts()
    }

    private fun paintTexts() {
        textAdapter.submit(
            texts.map { LineAdapter.Line(it.key, it.address.ifBlank { "Message" }, it.body) },
            selectedText
        )
    }

    private fun paintSelection() {
        val named = pickedName.isNotBlank() || pickedDossier.isNotBlank()
        val title = listOf(pickedName, pickedDossier).filter { it.isNotBlank() }.distinct().joinToString(" · ")
        findViewById<TextView>(R.id.relation_pick)?.text = if (named) title else "Choisissez un contact ou un dossier."
        findViewById<View>(R.id.relation_actions)?.visibility = if (named) View.VISIBLE else View.GONE
        findViewById<View>(R.id.relation_exchange_label)?.visibility = if (named) View.VISIBLE else View.GONE
        if (!named) {
            exchangeAdapter.submit(emptyList(), "")
            return
        }
        val phone = Phone.digits(pickedPhone)
        val lines = ArrayList<LineAdapter.Line>()
        rows.filter { row ->
            val sameClient = pickedName.isNotBlank() && row.clientNom.equals(pickedName, ignoreCase = true)
            val sameDossier = pickedDossier.isNotBlank() && row.dossiers.contains(pickedDossier, ignoreCase = true)
            val samePhone = phone.isNotBlank() && Phone.digits(row.telephone) == phone
            sameClient || sameDossier || samePhone
        }.take(20).forEach { row ->
            lines.add(LineAdapter.Line(Phone.key(row.telephone, row.at), "Appel · ${row.telephone}", row.clientNom))
        }
        texts.filter { phone.isNotBlank() && Phone.digits(it.address) == phone }.take(10).forEach {
            lines.add(LineAdapter.Line(it.key, "SMS · ${it.address}", it.body))
        }
        exchangeAdapter.submit(lines, "")
    }

    private fun loadRelationHome() {
        val token = prefs.getString("token", "").orEmpty()
        if (token.isBlank() || !Net.online(this)) return
        dossierCount = -2
        lifecycleScope.launch {
            val count = withContext(Dispatchers.IO) {
                try {
                    Api(SERVER, token).suivi("", "").dossiers.size
                } catch (_: Exception) {
                    -1
                }
            }
            if (count >= 0) dossierCount = count else dossierCount = -1
            findViewById<View>(R.id.relation_dossier)?.visibility = if (dossierCount == 0) View.GONE else View.VISIBLE
        }
    }

    private fun selectedPhone(): String {
        if (selectedText.isNotBlank()) return texts.firstOrNull { it.key == selectedText }?.address.orEmpty()
        return rows.firstOrNull { Phone.key(it.telephone, it.at) == selectedKey }?.telephone.orEmpty()
    }

    private fun addSelectedContact() {
        if (!Accounts.isActive(this)) {
            showAccount()
            return
        }
        val row = rows.firstOrNull { Phone.key(it.telephone, it.at) == selectedKey }
        if (row != null) {
            askCompany(row)
            return
        }
        val phone = selectedPhone()
        if (phone.isBlank()) {
            status("Choisissez un appel ou un message.")
            return
        }
        askCompany(Api.CallRow("", java.time.Instant.now().toString(), phone, "", "", "", "", false))
    }

    private fun showNote() {
        if (selectedKey.isBlank()) {
            status(if (selectedText.isBlank()) "Choisissez un appel." else "La note se range sur un appel.")
            return
        }
        findViewById<View>(R.id.note_box).visibility = View.VISIBLE
    }

    private fun placeCall(number: String) {
        val digits = Phone.digits(number)
        if (digits.isBlank()) {
            status("Pas de numéro pour appeler.")
            return
        }
        val tel = Uri.parse("tel:$digits")
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CALL_PHONE) == PackageManager.PERMISSION_GRANTED) {
            startActivity(Intent(Intent.ACTION_CALL, tel))
        } else {
            startActivity(Intent(Intent.ACTION_DIAL, tel))
        }
    }

    private fun placeSms(number: String) {
        val digits = Phone.digits(number)
        if (digits.isBlank()) {
            status("Pas de numéro pour le SMS.")
            return
        }
        startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:$digits")))
    }

    private fun placeMail(email: String) {
        if (email.isBlank()) {
            status("Pas d'adresse mail pour ce contact.")
            return
        }
        startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:$email")))
    }

    private fun initials(email: String): String {
        val local = email.substringBefore("@").replace(Regex("[^A-Za-z0-9]+"), " ").trim()
        val parts = local.split(" ").filter { it.isNotBlank() }
        val letters = when {
            parts.size >= 2 -> "${parts[0].first()}${parts[1].first()}"
            parts.size == 1 && parts[0].length >= 2 -> parts[0].take(2)
            parts.size == 1 -> parts[0]
            else -> "?"
        }
        return letters.uppercase(Locale.FRENCH)
    }

    private fun status(text: String) {
        findViewById<TextView>(R.id.status).text = text
    }

    private fun hideKeyboard() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
        imm.hideSoftInputFromWindow(window.decorView.windowToken, 0)
    }
}
