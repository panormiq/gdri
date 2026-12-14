package fr.gdrinnovation.relation

import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import androidx.core.content.ContextCompat

object ContactBook {
    fun names(context: Context, number: String, cached: String = ""): Pair<String, String> {
        val fromBook = fromContacts(context, number)
        if (fromBook.first.isNotBlank() || fromBook.second.isNotBlank()) return fromBook
        return split(cached)
    }

    private fun fromContacts(context: Context, number: String): Pair<String, String> {
        if (Phone.digits(number).isBlank()) return "" to ""
        if (ContextCompat.checkSelfPermission(context, android.Manifest.permission.READ_CONTACTS) != PackageManager.PERMISSION_GRANTED) {
            return "" to ""
        }
        val lookup = Uri.withAppendedPath(ContactsContract.PhoneLookup.CONTENT_FILTER_URI, Uri.encode(number))
        val found = context.contentResolver.query(
            lookup,
            arrayOf(ContactsContract.PhoneLookup.CONTACT_ID, ContactsContract.PhoneLookup.DISPLAY_NAME),
            null,
            null,
            null
        ) ?: return "" to ""
        found.use { cursor ->
            if (!cursor.moveToFirst()) return "" to ""
            val id = cursor.getString(0).orEmpty()
            val display = cursor.getString(1).orEmpty()
            val structured = structured(context, id)
            if (structured.first.isNotBlank() || structured.second.isNotBlank()) return structured
            return split(display)
        }
    }

    private fun structured(context: Context, contactId: String): Pair<String, String> {
        if (contactId.isBlank()) return "" to ""
        val cursor = context.contentResolver.query(
            ContactsContract.Data.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.StructuredName.GIVEN_NAME,
                ContactsContract.CommonDataKinds.StructuredName.FAMILY_NAME
            ),
            "${ContactsContract.Data.CONTACT_ID}=? AND ${ContactsContract.Data.MIMETYPE}=?",
            arrayOf(contactId, ContactsContract.CommonDataKinds.StructuredName.CONTENT_ITEM_TYPE),
            null
        ) ?: return "" to ""
        cursor.use {
            if (!it.moveToFirst()) return "" to ""
            return it.getString(0).orEmpty().trim() to it.getString(1).orEmpty().trim()
        }
    }

    private fun split(display: String): Pair<String, String> {
        val parts = display.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
        if (parts.isEmpty()) return "" to ""
        if (parts.size == 1) return "" to parts[0]
        return parts.dropLast(1).joinToString(" ") to parts.last()
    }
}
