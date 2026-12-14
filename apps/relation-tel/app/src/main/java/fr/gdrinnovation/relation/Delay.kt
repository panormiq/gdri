package fr.gdrinnovation.relation

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

object Delay {
    private val zone = ZoneId.systemDefault()
    private val day = DateTimeFormatter.ofPattern("d MMM", Locale.FRENCH)

    fun days(iso: String): Long? {
        val at = instant(iso) ?: return null
        return ChronoUnit.DAYS.between(at.atZone(zone).toLocalDate(), LocalDate.now(zone))
    }

    fun badge(iso: String): String {
        val count = days(iso) ?: return ""
        return if (count <= 0) "auj." else "$count j"
    }

    fun span(count: Long): String {
        return when {
            count <= 0L -> "aujourd'hui"
            count == 1L -> "1 jour"
            else -> "$count jours"
        }
    }

    fun line(iso: String): String {
        val at = instant(iso) ?: return ""
        val count = days(iso) ?: return ""
        val whenSent = day.format(at.atZone(zone))
        return "Envoyé le $whenSent · sans réponse depuis ${span(count)}"
    }

    private fun instant(iso: String): Instant? {
        val raw = iso.trim()
        if (raw.isBlank()) return null
        return try {
            Instant.parse(raw)
        } catch (_: Exception) {
            val dayPart = raw.take(10)
            if (dayPart.length < 10) null else try {
                Instant.parse("${dayPart}T00:00:00Z")
            } catch (_: Exception) {
                null
            }
        }
    }
}
