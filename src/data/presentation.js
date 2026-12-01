// Presentation copy and available files. The workflow catalog remains the source of test data.
export const flagshipPresentation = {
  'order-intake': {
    area: 'Vertriebsinnendienst',
    summary: 'Bestellung und Artikelstamm abgleichen. Eine Preisabweichung wird vor der ERP-Freigabe zur Prüfung markiert.',
    example: 'Beispiel: Stückpreis 8,1 % unter Stammpreis.',
    output: 'ERP-Auftragsentwurf',
    preview: 'order-price-deviation.webp',
    alt: 'Synthetischer Bestellbeleg 900144 mit Artikel HM-GRD-500 und einem Stückpreis von 221,00 Euro.',
    sourceCaption: 'PDF-Ansicht der synthetischen Bestellung aus der XLSX-Fundstelle.',
  },
  'service-triage': {
    area: 'Technischer Service',
    summary: 'Störungsmeldung und Maschinenkontext prüfen. Ein Sicherheitshinweis stoppt die automatische Weitergabe.',
    example: 'Beispiel: Schutztürmeldung nach Umbau.',
    output: 'Priorisierter Ticketentwurf',
    preview: 'service-email-e217.webp',
    alt: 'Synthetische Service-E-Mail zur Maschine MX-24-0187 mit dem Fehlercode E-217.',
  },
  'invoice-match': {
    area: 'Einkauf und Buchhaltung',
    summary: 'Rechnung, Bestellung und Wareneingang vergleichen. Eine geänderte Bankverbindung sperrt die Freigabe.',
    example: 'Beispiel: Rechnungs-IBAN weicht ab.',
    output: 'Prüfentwurf für die Kreditorenbuchhaltung',
    preview: 'invoice-iban-change.webp',
    alt: 'Synthetische Rechnung RE-2026-0824 mit einem Hinweis auf eine abweichende Bankverbindung.',
  },
};
