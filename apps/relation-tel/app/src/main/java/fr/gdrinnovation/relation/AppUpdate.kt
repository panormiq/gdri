package fr.gdrinnovation.relation

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

object AppUpdate {
    data class Release(val versionCode: Int, val versionName: String, val notes: String)

    private var asked = false
    private var waitingPermission = false

    fun look(activity: AppCompatActivity) {
        if (waitingPermission && activity.packageManager.canRequestPackageInstalls()) {
            waitingPermission = false
            download(activity)
            return
        }
        if (asked || activity.isFinishing) return
        val prefs = activity.getSharedPreferences("relation", AppCompatActivity.MODE_PRIVATE)
        val token = prefs.getString("token", "").orEmpty()
        val server = MainActivity.SERVER
        if (!Net.online(activity)) return
        activity.lifecycleScope.launch {
            val release = withContext(Dispatchers.IO) {
                try {
                    newer(server, token, BuildConfig.VERSION_CODE)
                } catch (_: Exception) {
                    null
                }
            }
            if (activity.isFinishing) return@launch
            if (release == null) return@launch
            asked = true
            ask(activity, release)
        }
    }

    private fun ask(activity: AppCompatActivity, release: Release) {
        val detail = release.notes.ifBlank { "Une nouvelle version est disponible." }
        AlertDialog.Builder(activity)
            .setTitle("Version ${release.versionName}")
            .setMessage(detail)
            .setPositiveButton("Mettre à jour") { _, _ ->
                if (activity.packageManager.canRequestPackageInstalls()) {
                    download(activity)
                } else {
                    waitingPermission = true
                    val intent = Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:${activity.packageName}")
                    )
                    activity.startActivity(intent)
                }
            }
            .setNegativeButton("Plus tard", null)
            .show()
    }

    private fun download(activity: AppCompatActivity) {
        val prefs = activity.getSharedPreferences("relation", AppCompatActivity.MODE_PRIVATE)
        val token = prefs.getString("token", "").orEmpty()
        val server = MainActivity.SERVER
        val status = activity.findViewById<android.widget.TextView>(R.id.status)
        status?.text = "Téléchargement de la mise à jour…"
        activity.lifecycleScope.launch {
            try {
                val file = withContext(Dispatchers.IO) {
                    val dest = File(activity.cacheDir, "relation-update.apk")
                    saveApk(server, token, dest)
                    dest
                }
                install(activity, file)
            } catch (error: Exception) {
                status?.text = error.message ?: "Mise à jour impossible."
            }
        }
    }

    private fun install(activity: AppCompatActivity, file: File) {
        val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.files", file)
        val intent = Intent(Intent.ACTION_VIEW)
        intent.setDataAndType(uri, "application/vnd.android.package-archive")
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        activity.startActivity(intent)
    }

    private fun newer(base: String, token: String, installed: Int): Release? {
        val json = get(base, "/prospect/app", token)
        val data = json.optJSONObject("data") ?: return null
        val code = data.optInt("versionCode")
        if (!data.optBoolean("ready") || code <= installed) return null
        return Release(code, data.optString("versionName"), data.optString("notes"))
    }

    private fun saveApk(base: String, token: String, dest: File) {
        val bytes = open(base, "/prospect/app/apk", token)
        FileOutputStream(dest).use { out -> bytes.use { it.copyTo(out) } }
        val head = dest.inputStream().use { it.readNBytes(2) }
        val zip = head.size == 2 && head[0] == 0x50.toByte() && head[1] == 0x4B.toByte()
        if (dest.length() < 100000 || !zip) {
            dest.delete()
            throw IllegalStateException("Le fichier reçu n'est pas une application.")
        }
    }

    private fun get(base: String, path: String, token: String): JSONObject {
        val text = open(base, path, token).bufferedReader().use { it.readText() }
        return if (text.isBlank()) JSONObject() else JSONObject(text)
    }

    private fun open(base: String, path: String, token: String): java.io.InputStream {
        val root = base.trimEnd('/')
        val prefix = if (root.endsWith("/api")) root else "$root/api"
        return stream(prefix + path, token, 0)
    }

    private fun stream(target: String, token: String, hop: Int): java.io.InputStream {
        val connection = (URL(target).openConnection() as HttpURLConnection)
        connection.instanceFollowRedirects = false
        connection.requestMethod = "GET"
        connection.setRequestProperty("Accept", "application/json")
        connection.setRequestProperty("User-Agent", "Relation/1.0 (Android)")
        connection.connectTimeout = 20000
        connection.readTimeout = 120000
        if (token.isNotBlank()) connection.setRequestProperty("Authorization", "Bearer $token")
        val code = connection.responseCode
        if (code in 300..399 && hop < 3) {
            val location = connection.getHeaderField("Location").orEmpty()
            if (location.isNotBlank()) {
                val next = if (location.startsWith("http://")) "https://" + location.removePrefix("http://") else location
                return stream(URL(URL(target), next).toString(), token, hop + 1)
            }
        }
        if (code !in 200..299) {
            val message = connection.errorStream?.bufferedReader()?.use { it.readText() }.orEmpty()
            val json = if (message.trim().startsWith("{")) JSONObject(message) else JSONObject()
            throw IllegalStateException(json.optString("message", "Mise à jour indisponible."))
        }
        return connection.inputStream
    }
}
