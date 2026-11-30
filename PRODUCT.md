# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Voyageurs directs (loisirs, affaires, diaspora, missions culturelles & FESPACO)** : cherchent un hébergement calme, authentique et sécurisé au cœur de Ouagadougou (quartier Dapoya), avec disponibilités fiables et réservation directe sans création de compte.
- **Équipe hôtelière (gérant, réception 24h/24, gouvernance)** : gère les arrivées/départs, le planning multi-chambres, le ménage, les tarifs saisonniers et les paiements au guichet (espèces FCFA/EUR, Mobile Money) depuis mobile ou ordinateur.
- **Établissements hôteliers partenaires (horizon SaaS multi-hôtels)** : chaque hôtel est isolé par `hotelId` dans la base Convex afin de pouvoir déployer la même plateforme sur plusieurs résidences indépendantes.

## Product Purpose

Offrir à la **Résidence Hôtel Lwili (Ouagadougou, Burkina Faso)** son premier site officiel de réservation directe sans commission (0 %) couplé à un espace de gestion hôtelière discret et temps réel. Le succès se mesure par une réservation fluide en moins de 3 minutes sans compte client, zéro double réservation (verrouillage ACID nuit par nuit), et un pilotage réception clair sur mobile et desktop.

## Positioning

Alternative aux plateformes OTA génériques et aux hôtels en béton standardisés : l'expérience numérique met en scène l'identité singulière de Lwili (architecture bioclimatique soudano-sahélienne en briques de terre cuite, toitures de chaume coniques, patrimoine textile *Lwili Peendé* et *Faso Dan Fani*, galerie de bronzes) tout en fournissant un moteur hôtelier natif adapté à l'Afrique de l'Ouest (tarification XOF/FCFA avec équivalent EUR indicatif, paiement à l'arrivée ou Mobile Money, conciergerie WhatsApp directe, portail de suivi par code `LWL-XXXX`).

## Operating Context

- **Localisation** : 12-63 Avenue Sacré-Cœur de Dapoya, Ouagadougou, Burkina Faso (GPS `12.3821001° N, -1.5219597° W`), ~10 min de l'aéroport international Thomas Sankara (OUA), fuseau `Africa/Ouagadougou` (UTC).
- **Horaires** : Réception et gardiennage 24h/24 ; arrivée dès 14h00, départ jusqu'à 12h00.
- **Connectivité & Mobile** : Forte part de consultations sur mobile en bande passante variable ; les routes publiques ne chargent aucun SDK d'authentification lourd afin de rester instantanées.
- **Accès administration discret (Variante B)** : aucun bouton ni lien d'administration n'apparaît jamais sur le frontend public. L'espace gérant vit sur une route secrète `/<portalSlug>/admin` (slug rotatif en un clic) protégée par Clerk et une vérification serveur Convex ; toute URL erronée ou `/admin` renvoie une page 404 neutre sans charger Clerk.

## Capabilities and Constraints

- **Stack technique** : TanStack Start + Vite 8 + React 19 + TypeScript + Tailwind CSS v4 + Convex (backend temps réel multi-hôtels avec table `roomNights` anti-double-réservation) + Clerk (chargé exclusivement sur la route admin).
- **Parcours public sans compte** : vitrine éditoriale (`/`), catalogue et recherche de disponibilité réelle (`/chambres`), calendrier mensuel anonymisé synchronisé (`/calendrier`), tunnel de réservation en 6 étapes (`/reservation`), services/FAQ/conditions (`/services`), suivi & annulation autonome par code + téléphone/email (`/ma-reservation`), et contact WhatsApp flottant discret.
- **Politique tarifaire et d'annulation** : devise officielle XOF (FCFA) avec conversion EUR indicative ; prix figé à la confirmation ; annulation gratuite jusqu'à 48h avant l'arrivée (14h00 UTC), pénalité de 50 % au-delà.
- **Contraintes de code** : séparation modulaire stricte des fichiers par responsabilité pour la lisibilité ; zéro exposition de secrets ou de liens admin dans le bundle public.
- **Décisions volontairement différées (V2)** : paiement en ligne CinetPay / PayDunya actif (actuellement préparé avec hold temporaire + règlement guichet en V1), noms civils des fondateurs/employés (discrétion privée par défaut).

## Brand Commitments

- **Nom officiel** : Résidence Hôtel Lwili (*Lwili* = oiseau / hirondelle / colombe en langue Mooré, inspiré du pagne traditionnel *Lwili Peendé*).
- **Langue** : Français éditorial chaleureux, précis et hospitalier.
- **Contraintes visuelles contraignantes** : angles strictement droits `0px` (`rounded-none`) sur l'ensemble de l'interface (seule exception : les portraits circulaires de la sphère 3D des avis clients), duo typographique `Lora` + `Plus Jakarta Sans` (chiffres tabulaires propres sans zéro barré), palette terre cuite / sable / pierre sombre.

## Evidence on Hand

- **Monographie vérifiée** : `HOTEL_LWILI_DOSSIER.md` (et dossier complet à la racine du workspace).
- **Photothèque réelle HD** : `public/images/` (vues d'architecture en terre cuite, bungalows ronds, suites, Faso Dan Fani, patios bougainvilliers, restaurant sous paillote, rooftop, bronzes, motif `lwili-pattern.png`).
- **Absences à ne jamais fabriquer** : ne pas inventer de noms de dirigeants/salariés ni de certifications officielles non documentées.

## Product Principles

1. **Hospitalité directe, zéro friction** : permettre au voyageur de vérifier une disponibilité et réserver en quelques clics sans compte ni commission.
2. **Vérité architecturale et matérielle** : refléter la rigueur géométrique, la terre cuite et la sérénité du sanctuaire plutôt que des modèles génériques de réservation.
3. **Fiabilité opérationnelle absolue** : aucune double réservation possible, tarifs transparents en FCFA, et outils gérant utilisables d'une main à la réception.
4. **Sécurité par discrétion et cloisonnement** : séparation stricte entre expérience publique légère et portail d'administration authentifié.

## Accessibility & Inclusion

- Conformité **WCAG 2.1 AA** sur tous les textes, placeholders, formulaires et contrôles interactifs (contraste ≥ 4.5:1 sur le texte courant, ≥ 3:1 sur les grands titres, cibles tactiles ≥ 44 px sur mobile, navigation clavier complète et respect de `prefers-reduced-motion`).
