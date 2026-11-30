/**
 * Données structurées JSON-LD `schema.org/Hotel` pour le SEO de la Résidence Hôtel Lwili.
 */
export function HotelJsonLd() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Hotel',
    name: 'Résidence Hôtel Lwili',
    description:
      'Résidence hôtelière de charme à Ouagadougou (quartier Dapoya). Bungalows ronds en terre cuite et toits de chaume, suites Faso Dan Fani, piscine et restaurant sous paillote.',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '12-63 Avenue Sacré-Cœur de Dapoya',
      addressLocality: 'Ouagadougou',
      addressCountry: 'BF',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 12.3821001,
      longitude: -1.5219597,
    },
    priceRange: '35 000 FCFA - 60 000 FCFA',
    currenciesAccepted: 'XOF, EUR, USD',
    checkinTime: '14:00',
    checkoutTime: '12:00',
    amenityFeature: [
      { '@type': 'LocationFeatureSpecification', name: 'Wi-Fi Fibre gratuit', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Piscine extérieure', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Climatisation individuelle', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Navette aéroport', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Parking privé sécurisé 24h/24', value: true },
    ],
  }

  return (
    <script
      dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      type="application/ld+json"
    />
  )
}
