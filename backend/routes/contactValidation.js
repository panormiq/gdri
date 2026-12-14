'use strict';

var ALLOWED_SUBJECTS = ['demande', 'devis', 'support', 'autre', 'audit', 'autodiagnostic'];

function cleanText(value, maxLength) {
    if (typeof value !== 'string') return '';
    return value.replace(/\0/g, '').trim().slice(0, maxLength);
}

function normalizeContactPayload(body) {
    var source = body && typeof body === 'object' ? body : {};
    var payload = {
        name: cleanText(source.name, 120),
        email: cleanText(source.email, 200).toLowerCase(),
        phone: cleanText(source.phone, 40),
        subject: cleanText(source.subject, 40),
        message: cleanText(source.message, 4000)
    };
    var errors = [];

    if (!payload.name) errors.push('name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) errors.push('email');
    if (ALLOWED_SUBJECTS.indexOf(payload.subject) === -1) errors.push('subject');
    if (!payload.message) errors.push('message');

    return { valid: errors.length === 0, errors: errors, payload: payload };
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

module.exports = {
    ALLOWED_SUBJECTS: ALLOWED_SUBJECTS,
    cleanText: cleanText,
    normalizeContactPayload: normalizeContactPayload,
    escapeHtml: escapeHtml
};
