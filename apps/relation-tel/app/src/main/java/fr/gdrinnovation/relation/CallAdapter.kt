package fr.gdrinnovation.relation

import android.content.Context
import android.content.res.ColorStateList
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.TextView
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

class CallAdapter(context: Context) : BaseAdapter() {
    private val inflater = LayoutInflater.from(context)
    private var items: List<Api.CallRow> = emptyList()
    private var selected = ""
    private var pending: Set<String> = emptySet()

    fun submit(next: List<Api.CallRow>, selectedKey: String, waiting: Set<String>) {
        items = next
        selected = selectedKey
        pending = waiting
        notifyDataSetChanged()
    }

    override fun getCount(): Int = items.size

    override fun getItem(position: Int): Api.CallRow = items[position]

    override fun getItemId(position: Int): Long = position.toLong()

    override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
        val view = convertView ?: inflater.inflate(R.layout.item_call, parent, false)
        val row = items[position]
        val key = Phone.key(row.telephone, row.at)
        view.setBackgroundResource(if (key == selected) R.drawable.bg_call_on else R.drawable.bg_call)
        view.findViewById<TextView>(R.id.phone).text = row.telephone.ifBlank { "Numéro inconnu" }
        view.findViewById<TextView>(R.id.who).text = row.clientNom.ifBlank { "À associer" }
        val extra = listOf(pretty(row.at), row.contactNom, row.devis, row.dossiers).filter { it.isNotBlank() }
        view.findViewById<TextView>(R.id.meta).text = extra.joinToString(" · ")
        val badge = view.findViewById<TextView>(R.id.badge)
        val (label, color) = when {
            row.id.isBlank() || key in pending -> "À envoyer" to 0xFFB45309.toInt()
            !row.noted -> "Note à faire" to 0xFF0F6E76.toInt()
            else -> "Noté" to 0xFF047857.toInt()
        }
        badge.text = label
        badge.backgroundTintList = ColorStateList.valueOf(color)
        return view
    }

    private fun pretty(raw: String): String {
        return try {
            val zoned = java.time.Instant.parse(Phone.canon(raw)).atZone(ZoneId.systemDefault())
            DateTimeFormatter.ofPattern("d MMM · HH:mm", Locale.FRENCH).format(zoned)
        } catch (_: Exception) {
            ""
        }
    }
}
