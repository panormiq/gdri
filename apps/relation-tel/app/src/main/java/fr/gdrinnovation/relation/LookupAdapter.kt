package fr.gdrinnovation.relation

import android.content.Context
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.TextView

class LookupAdapter(context: Context) : BaseAdapter() {
    data class Row(val id: String, val title: String, val detail: String, val badge: String)

    private val inflater = LayoutInflater.from(context)
    private var items: List<Row> = emptyList()
    private var selected = ""

    fun submit(next: List<Row>, selectedId: String) {
        items = next
        selected = selectedId
        notifyDataSetChanged()
    }

    override fun getCount(): Int = items.size

    override fun getItem(position: Int): Row = items[position]

    override fun getItemId(position: Int): Long = position.toLong()

    override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
        val view = convertView ?: inflater.inflate(R.layout.item_lookup, parent, false)
        val row = items[position]
        view.setBackgroundResource(if (row.id.isNotBlank() && row.id == selected) R.drawable.bg_call_on else R.drawable.bg_call)
        view.findViewById<TextView>(R.id.lookup_title).text = row.title
        view.findViewById<TextView>(R.id.lookup_detail).text = row.detail
        view.findViewById<TextView>(R.id.lookup_badge).text = row.badge
        return view
    }
}
