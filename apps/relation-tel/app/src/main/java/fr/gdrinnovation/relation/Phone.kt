package fr.gdrinnovation.relation

import java.time.Instant

object Phone {
    fun digits(value: String): String {
        var digits = value.filter { it.isDigit() }
        if (digits.startsWith("0033")) digits = "0" + digits.drop(4)
        else if (digits.startsWith("33") && digits.length >= 11) digits = "0" + digits.drop(2)
        if (digits.length == 9) digits = "0$digits"
        return digits
    }

    fun canon(raw: String): String {
        return try {
            val millis = Instant.parse(raw).toEpochMilli()
            val body = Instant.ofEpochMilli(millis).toString().removeSuffix("Z")
            if (!body.contains('.')) return "$body.000Z"
            val whole = body.substringBefore('.')
            val frac = body.substringAfter('.').padEnd(3, '0').take(3)
            "$whole.$frac" + "Z"
        } catch (_: Exception) {
            raw
        }
    }

    fun key(number: String, at: String): String = digits(number) + "|" + canon(at)
}
