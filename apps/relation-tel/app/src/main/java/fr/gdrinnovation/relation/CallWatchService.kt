package fr.gdrinnovation.relation

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

class CallWatchService : Service() {
    private val job = SupervisorJob()
    private val scope = CoroutineScope(job + Dispatchers.IO)
    private var loopStarted = false
    private var wasInCall = false
    private var callback: TelephonyCallback? = null
    private var network: ConnectivityManager.NetworkCallback? = null
    private var lastPush = 0L
    private var lastRappel = 0L

    @Suppress("DEPRECATION")
    private var listener: PhoneStateListener? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val notice = ongoing()
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(ONGOING_ID, notice, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(ONGOING_ID, notice)
        }
        if (!loopStarted) {
            loopStarted = true
            listen()
            watchNetwork()
            scope.launch {
                catchUp()
                while (isActive) {
                    try {
                        val before = Outbox.count(this@CallWatchService)
                        val result = Outbox.flush(this@CallWatchService, false)
                        if (result.rows != null || (before > 0 && result.sent)) {
                            withContext(Dispatchers.Main) { refresh?.invoke() }
                        }
                    } catch (_: Exception) {
                    }
                    try {
                        offer()
                    } catch (_: Exception) {
                    }
                    try {
                        remind()
                    } catch (_: Exception) {
                    }
                    delay(20000)
                }
            }
        }
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        try {
            start(applicationContext)
        } catch (_: Exception) {
        }
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        val telephony = getSystemService(TelephonyManager::class.java)
        if (Build.VERSION.SDK_INT >= 31) {
            callback?.let { telephony.unregisterTelephonyCallback(it) }
        } else {
            @Suppress("DEPRECATION")
            listener?.let { telephony.listen(it, PhoneStateListener.LISTEN_NONE) }
        }
        network?.let { runCatching { getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(it) } }
        network = null
        scope.cancel()
        super.onDestroy()
    }

    private fun watchNetwork() {
        if (network != null) return
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                scope.launch { pushPending() }
            }

            override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                if (caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)) {
                    scope.launch { pushPending() }
                }
            }
        }
        network = callback
        try {
            getSystemService(ConnectivityManager::class.java).registerNetworkCallback(
                NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(),
                callback
            )
        } catch (_: Exception) {
            network = null
        }
    }

    private suspend fun pushPending() {
        if (!Net.online(this)) return
        val now = System.currentTimeMillis()
        if (now - lastPush < 15000) return
        lastPush = now
        try {
            val before = Outbox.count(this)
            val result = Outbox.flush(this, before > 0)
            if (result.rows != null || (before > 0 && result.sent)) {
                withContext(Dispatchers.Main) { refresh?.invoke() }
            }
            offer()
        } catch (_: Exception) {
        }
    }

    @Suppress("DEPRECATION")
    private fun listen() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) return
        val telephony = getSystemService(TelephonyManager::class.java)
        if (Build.VERSION.SDK_INT >= 31) {
            val created = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
                override fun onCallStateChanged(state: Int) = onState(state)
            }
            callback = created
            telephony.registerTelephonyCallback(mainExecutor, created)
        } else {
            val created = object : PhoneStateListener() {
                override fun onCallStateChanged(state: Int, phoneNumber: String?) = onState(state)
            }
            listener = created
            telephony.listen(created, PhoneStateListener.LISTEN_CALL_STATE)
        }
    }

    private fun onState(state: Int) {
        val active = state == TelephonyManager.CALL_STATE_OFFHOOK || state == TelephonyManager.CALL_STATE_RINGING
        if (active && !wasInCall) {
            wasInCall = true
            scope.launch {
                repeat(12) {
                    if (!wasInCall) return@launch
                    catchUp()
                    delay(1500)
                }
            }
        }
        if (state == TelephonyManager.CALL_STATE_IDLE && wasInCall) {
            wasInCall = false
            scope.launch {
                delay(1500)
                catchUp()
            }
        }
    }

    private suspend fun catchUp() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_CALL_LOG) != PackageManager.PERMISSION_GRANTED) return
        val prefs = getSharedPreferences("relation", MODE_PRIVATE)
        if (!Accounts.isActive(this)) return
        val since = prefs.getLong("lastWatchAt", System.currentTimeMillis() - 15L * 60 * 1000) - 120_000L
        val calls = JSONArray()
        val freshRows = ArrayList<Api.CallRow>()
        val cursor = contentResolver.query(
            android.provider.CallLog.Calls.CONTENT_URI,
            arrayOf(
                android.provider.CallLog.Calls.NUMBER,
                android.provider.CallLog.Calls.DATE,
                android.provider.CallLog.Calls.DURATION,
                android.provider.CallLog.Calls.TYPE,
                android.provider.CallLog.Calls.CACHED_NAME
            ),
            "${android.provider.CallLog.Calls.DATE} > ?",
            arrayOf(since.toString()),
            "${android.provider.CallLog.Calls.DATE} DESC"
        )
        cursor?.use {
            var count = 0
            while (it.moveToNext() && count < 5) {
                val number = it.getString(0) ?: ""
                if (Phone.digits(number).isBlank()) continue
                val at = Phone.canon(Instant.ofEpochMilli(it.getLong(1)).toString())
                val who = ContactBook.names(this, number, it.getString(4).orEmpty())
                val item = JSONObject()
                item.put("number", number)
                item.put("at", at)
                item.put("durationSec", it.getInt(2))
                item.put("direction", if (it.getInt(3) == android.provider.CallLog.Calls.OUTGOING_TYPE) "sortant" else "entrant")
                item.put("prenom", who.first)
                item.put("nom", who.second)
                calls.put(item)
                freshRows.add(Api.CallRow("", at, number, "", "", "", "", false))
                count += 1
            }
        }
        if (calls.length() == 0) return
        Accounts.saveCalls(this, Accounts.mergeCalls(Accounts.loadCalls(this), freshRows))
        Outbox.enqueueImport(this, calls)
        prefs.edit().putLong("lastWatchAt", System.currentTimeMillis()).apply()
        val result = try {
            Outbox.flush(this, true)
        } catch (_: Exception) {
            SyncResult(false, null, "")
        }
        val newest = calls.optJSONObject(0)
        val number = newest?.optString("number").orEmpty()
        val key = Phone.key(number, newest?.optString("at").orEmpty())
        if (prefs.getString("lastNotified", "") != key) {
            prefs.edit().putString("lastNotified", key).apply()
            val match = result.rows?.firstOrNull { Phone.key(it.telephone, it.at) == key }
            if (match != null) notifyCall(match) else notifyQueued(number)
        }
        withContext(Dispatchers.Main) { refresh?.invoke() }
    }

    private fun remind() {
        val now = System.currentTimeMillis()
        if (now - lastRappel < 15 * 60 * 1000L) return
        val prefs = getSharedPreferences("relation", MODE_PRIVATE)
        val token = prefs.getString("token", "").orEmpty()
        if (token.isBlank()) return
        lastRappel = now
        val api = Api(MainActivity.SERVER, token)
        api.rappels().forEach { row ->
            notifyRappel(row)
            try {
                api.rappelVu(row.dossierId, row.etape)
            } catch (_: Exception) {
            }
        }
    }

    private fun notifyRappel(row: Api.Rappel) {
        val open = PendingIntent.getActivity(
            this,
            row.dossierId.hashCode(),
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notice = NotificationCompat.Builder(this, CALLS)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("Rappel rendez-vous")
            .setContentText(row.titre)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        manager().notify(RAPPEL_ID + (row.dossierId + row.etape).hashCode(), notice)
    }

    private suspend fun offer() {
        if (MainActivity.onScreen) {
            manager().cancel(PROPOSAL_ID)
            return
        }
        val prefs = getSharedPreferences("relation", MODE_PRIVATE)
        val server = MainActivity.SERVER
        val token = prefs.getString("token", "").orEmpty()
        if (token.isBlank()) return
        val proposal = Api(server, token).nextProposal() ?: return
        if (!remember(this, proposal.id)) {
            try {
                Api(server, token).consumeProposal(proposal.id)
            } catch (_: Exception) {
            }
            return
        }
        val who = proposal.nom.ifBlank { proposal.telephone }
        val pending = directCall(proposal.telephone)
        val notice = NotificationCompat.Builder(this, CALLS)
            .setSmallIcon(android.R.drawable.sym_action_call)
            .setContentTitle("Appeler")
            .setContentText(who)
            .setContentIntent(pending)
            .addAction(NotificationCompat.Action.Builder(android.R.drawable.sym_action_call, "Appeler", pending).build())
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .build()
        manager().notify(PROPOSAL_ID, notice)
        try {
            Api(server, token).consumeProposal(proposal.id)
        } catch (_: Exception) {
        }
    }

    private fun directCall(telephone: String): PendingIntent {
        val call = Intent(Intent.ACTION_CALL, Uri.parse("tel:$telephone"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        return PendingIntent.getActivity(
            this,
            telephone.hashCode(),
            call,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun notifyCall(row: Api.CallRow) {
        val known = row.clientNom.isNotBlank()
        val title = if (known) "Appel enregistré" else "Numéro à associer"
        val text = if (known) row.clientNom else row.telephone
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val notice = NotificationCompat.Builder(this, CALLS)
            .setSmallIcon(android.R.drawable.sym_action_call)
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        manager().notify(CALL_ID, notice)
    }

    private fun notifyQueued(number: String) {
        val open = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val text = if (number.isBlank()) "Envoi au retour du réseau." else "$number · envoi au retour du réseau"
        val notice = NotificationCompat.Builder(this, CALLS)
            .setSmallIcon(android.R.drawable.sym_action_call)
            .setContentTitle("Appel gardé")
            .setContentText(text)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        manager().notify(CALL_ID, notice)
    }

    private fun ongoing(): Notification {
        manager()
        return NotificationCompat.Builder(this, WATCH)
            .setSmallIcon(android.R.drawable.sym_action_call)
            .setContentTitle("Relation suit les appels")
            .setContentText("Les appels partent tout de suite, ou dès le retour du réseau.")
            .setOngoing(true)
            .build()
    }

    private fun manager(): NotificationManager {
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(WATCH, "Suivi des appels", NotificationManager.IMPORTANCE_LOW))
            manager.createNotificationChannel(NotificationChannel(CALLS, "Appels Relation", NotificationManager.IMPORTANCE_HIGH))
        }
        return manager
    }

    companion object {
        private const val ONGOING_ID = 40
        private const val CALL_ID = 41
        private const val PROPOSAL_ID = 42
        private const val RAPPEL_ID = 43
        private const val WATCH = "relation-watch"
        private const val CALLS = "relation-calls"
        var refresh: (() -> Unit)? = null

        fun start(context: Context) {
            ContextCompat.startForegroundService(context, Intent(context, CallWatchService::class.java))
        }

        fun reportIncoming(context: Context, number: String) {
            if (Phone.digits(number).isBlank() || !Accounts.isActive(context)) return
            val who = ContactBook.names(context, number, "")
            val item = JSONObject()
            item.put("number", number)
            item.put("at", Phone.canon(Instant.now().toString()))
            item.put("durationSec", 0)
            item.put("direction", "entrant")
            item.put("prenom", who.first)
            item.put("nom", who.second)
            Outbox.enqueueImport(context, JSONArray().put(item))
            try {
                Outbox.flush(context, false)
            } catch (_: Exception) {
            }
            start(context)
        }

        fun cancelProposal(context: Context) {
            context.getSystemService(NotificationManager::class.java).cancel(PROPOSAL_ID)
        }

        fun remember(context: Context, id: String): Boolean = synchronized(this) {
            val prefs = context.getSharedPreferences("relation", Context.MODE_PRIVATE)
            val seen = prefs.getStringSet("seenProposals", emptySet())?.toMutableSet() ?: mutableSetOf()
            if (!seen.add(id)) return false
            prefs.edit().putStringSet("seenProposals", seen).apply()
            true
        }
    }
}

class BootWatchReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (!Accounts.isActive(context)) return
        try {
            CallWatchService.start(context)
        } catch (_: Exception) {
        }
    }
}
