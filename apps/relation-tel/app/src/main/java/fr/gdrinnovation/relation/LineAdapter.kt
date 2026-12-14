package fr.gdrinnovation.relation

import android.content.Context
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.TextView

class LineAdapter(context: Context) : BaseAdapter() {
    data class Line(val key: String, val title: String, val meta: String)

    private val inflater = LayoutInflater.from(context)
    private var items: List<Line> = emptyList()
    private var selected = ""

    fun submit(next: List<Line>, selectedKey: String) {
        items = next
        selected = selectedKey
        notifyDataSetChanged()
    }

    override fun getCount(): Int = items.size

    override fun getItem(position: Int): Line = items[position]

    override fun getItemId(position: Int): Long = position.toLong()

    override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
        val view = convertView ?: inflater.inflate(R.layout.item_line, parent, false)
        val row = items[position]
        view.setBackgroundResource(if (row.key == selected && selected.isNotBlank()) R.drawable.bg_call_on else R.drawable.bg_call)
        view.findViewById<TextView>(R.id.line_title).text = row.title
        view.findViewById<TextView>(R.id.line_meta).text = row.meta
        return view
    }
}
