---
name: Résidence Hôtel Lwili
description: Sanctuaire d'architecture soudano-sahélienne en terre cuite et plateforme de réservation directe à Ouagadougou
colors:
  terracotta-primary: "oklch(0.4650 0.1470 24.9381)"
  terracotta-action: "#b45309"
  terracotta-deep: "#92400e"
  sahel-gold: "#fcd34d"
  sand-canvas: "#faf8f5"
  ivory-surface: "#ffffff"
  limestone-tint: "#fbf9f6"
  stone-border: "#e7e5e4"
  ebony-ink: "#181513"
  night-sanctuary: "#141210"
  obsidian-deep: "#0c0a09"
  warm-slate: "#57534e"
  emerald-available: "#047857"
  crimson-destructive: "oklch(0.4437 0.1613 26.8994)"
typography:
  display:
    fontFamily: "Lora, 'Lora Fallback', Georgia, 'Times New Roman', serif"
    fontSize: "3.75rem"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Lora, 'Lora Fallback', Georgia, 'Times New Roman', serif"
    fontSize: "2.25rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Lora, 'Lora Fallback', Georgia, 'Times New Roman', serif"
    fontSize: "1.25rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Plus Jakarta Sans', 'Plus Jakarta Sans Fallback', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "'Plus Jakarta Sans', 'Plus Jakarta Sans Fallback', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.12em"
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  section: "96px"
components:
  button-primary:
    backgroundColor: "{colors.ebony-ink}"
    textColor: "{colors.ivory-surface}"
    rounded: "{rounded.none}"
    padding: "10px 24px"
    height: "44px"
  button-terracotta:
    backgroundColor: "{colors.terracotta-action}"
    textColor: "{colors.ivory-surface}"
    rounded: "{rounded.none}"
    padding: "10px 24px"
    height: "44px"
  button-terracotta-hover:
    backgroundColor: "{colors.terracotta-deep}"
    textColor: "{colors.ivory-surface}"
    rounded: "{rounded.none}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ebony-ink}"
    rounded: "{rounded.none}"
    padding: "10px 24px"
    height: "44px"
  input-field:
    backgroundColor: "{colors.sand-canvas}"
    textColor: "{colors.ebony-ink}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
    height: "44px"
  card-editorial:
    backgroundColor: "{colors.ivory-surface}"
    textColor: "{colors.ebony-ink}"
    rounded: "{rounded.none}"
    padding: "24px"
---

# Design System: Résidence Hôtel Lwili

## Overview

**Creative North Star: "Le Sanctuaire de Terre Cuite"**

Le système visuel de la Résidence Hôtel Lwili traduit dans le numérique la matérialité de l'architecture soudano-sahélienne d'Ouagadougou : murs de briques de terre cuite aux arêtes nettes, fraîcheur des cours intérieures sable et écru, obscurité feutrée des soirées sous paillote et lumière dorée du crépuscule. Les surfaces publiques (vitrine, chambres, calendrier, réservation) privilégient l'immersion éditoriale et la sérénité, tandis que l'espace d'administration mise sur la densité lisible, la précision tabulaire et la réactivité opérationnelle.

Chaque surface rejette les arrondis génériques, les effets néon, les dégradés décoratifs sur le texte et les étiquettes marketing au-dessus des titres. La photographie architecturale 4K, les bordures minces en pierre chaude et la hiérarchie typographique portent seules l'autorité visuelle.

**Key Characteristics:**
- Géométrie architecturale stricte à angles droits (0px partout, hors sphère 3D de portraits).
- Alternance assumée entre en-têtes nocturnes profonds et surfaces diurnes sable/ivoire à contraste élevé.
- Typographie éditoriale douce associant sérif humaniste (`Lora`) et sans-sérif tabulaire sans zéro barré (`Plus Jakarta Sans`).
- Micro-interactions retenues, à décélération exponentielle, respectueuses de `prefers-reduced-motion`.

## Colors

Une palette matérielle ancrée dans l'argile cuite, le sable clair et l'ébène nocturne, où l'accent terre cuite reste rare afin de guider l'action de réservation.

### Primary
- **Terre Cuite Signature** (`terracotta-primary` / `terracotta-action`): Couleur d'action principale des boutons de réservation directe, états sélectionnés, dates actives du calendrier et repères de focus.
- **Ocre Profond** (`terracotta-deep`): État de survol et d'appui des boutons terre cuite.

### Secondary
- **Or Crépusculaire** (`sahel-gold`): Accent lumineux réservé aux surfaces sombres (mots mis en valeur dans les en-têtes sombres, étoiles d'avis, filtres actifs sur fond nocturne).

### Tertiary
- **Émeraude Disponibilité** (`emerald-available`): Indicateur sémantique des chambres disponibles, statuts confirmés et bouton d'accès WhatsApp.
- **Carmin Alerte** (`crimson-destructive`): Annulations, erreurs de validation et actions destructives.

### Neutral
- **Sable Clair** (`sand-canvas`): Toile de fond principale des pages fonctionnelles (`/chambres`, `/calendrier`, `/reservation`, `/services`, `/ma-reservation`) et des champs de saisie.
- **Ivoire Pur** (`ivory-surface`): Cartes, panneaux de formulaire, conteneurs de calendrier et section manifeste.
- **Pierre Calcaire** (`limestone-tint`): Fond subtil des en-têtes de tableaux et boutons inactifs.
- **Bordure Pierre** (`stone-border`): Filets structurels de 1px remplaçant les ombres excessives.
- **Encre Ébène** (`ebony-ink`): Texte principal sur fond clair et boutons noirs de contraste maximal.
- **Ardoise Chaude** (`warm-slate`): Texte secondaire, métadonnées, compteurs et placeholders (contraste ≥ 6.6:1 sur sable et ivoire).
- **Nuit de Dapoya** (`night-sanctuary` / `obsidian-deep`): En-têtes éditoriaux sombres, navigation déroulante, rideau d'ouverture et section d'immersion.

### Named Rules
**The Clay & Ink Rule.** Les accents terre cuite et or restent limités aux actions primaires, prix totaux et états actifs (< 10 % de la surface visible).
**The Accessible Stone Rule.** Sur fond clair (`#ffffff` ou `#faf8f5`), aucun texte fonctionnel ou placeholder ne descend sous `#57534e` (`warm-slate`) afin de garantir WCAG AA (≥ 4.5:1) partout.

## Typography

**Display Font:** `Lora` (avec repli `Georgia, 'Times New Roman', serif`)
**Body Font:** `Plus Jakarta Sans` (avec repli `-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`)
**Label/Mono Font:** `Plus Jakarta Sans` avec `font-variant-numeric: lining-nums tabular-nums` (aucune police monospace à zéro barré dans l'interface publique)

**Character:** L'alliance de `Lora` en romain posé et de `Plus Jakarta Sans` en corps net confère une autorité d'hôtel-galerie chaleureuse tout en rendant les tarifs FCFA, dates et codes `LWL-XXXX` immédiatement scannables.

### Hierarchy
- **Display** (400, 3rem–3.75rem / 48px–60px, line-height 1.1, tracking -0.015em): Titres `<h1>` des pages et en-têtes d'immersion, en romain `Lora` avec `text-wrap: balance`.
- **Headline** (400, 1.875rem–2.25rem / 30px–36px, line-height 1.2): Titres de sections `<h2>` en `Lora` équilibré.
- **Title** (400–500, 1.125rem–1.375rem / 18px–22px, line-height 1.3): Noms de chambres, suites, services et dialogues en `Lora`.
- **Body** (400, 0.875rem–1rem / 14px–16px, line-height 1.6, mesure 60–68ch): Paragraphes narratifs, descriptions et réponses FAQ avec `text-wrap: pretty`.
- **Label** (500–600, 0.75rem / 12px — plancher absolu 11px, tracking 0.1em–0.14em, majuscules): Étiquettes de champs, boutons, badges de statut et fils d'Ariane.

### Named Rules
**The No-Kicker Rule.** Aucun bandeau ou micro-label majuscule flottant au-dessus d'un titre de section ou de hero ; utiliser un fil d'Ariane `<nav>` ou laisser le titre porter seul sa hiérarchie.
**The Clean Numerals Rule.** Tout tarif en FCFA/EUR, horaire, compteur de nuits ou code de réservation utilise `tabular-nums` en `Plus Jakarta Sans` sans zéro barré.
**The 11px Legibility Floor.** Aucun texte fonctionnel, badge, compteur ou légende ne descend sous 11px (12px recommandé).

## Layout

Système fluide centré sur deux largeurs de conteneur selon le mode de surface : `max-w-6xl` / `max-w-7xl` (1152px–1280px) pour les sections éditoriales et `max-w-[1440px]` à `max-w-[1600px]` pour le catalogue, le calendrier et le tunnel de réservation (grille 12 colonnes : 8 colonnes de contenu principal + 4 colonnes récapitulatif sticky sur desktop).

L'espacement suit la base 4px (`--spacing: 0.25rem`) : groupes serrés (`8px`–`16px`), cartes aérées (`20px`–`32px`), respiration généreuse entre sections (`64px`–`128px`). Les paragraphes longs sont contraints à `max-w-[62ch]`–`max-w-[68ch]`. Sur mobile (`< 768px`), toutes les grilles passent en colonne unique avec cibles tactiles ≥ 44px et tiroir de navigation dédié.

## Elevation & Depth

Système majoritairement plat à **séparation tonale et filets 1px** (bordure pierre claire sur fond diurne, filet blanc translucide à 15 % sur fond sombre). Les ombres restent rares, teintées d'argile sombre (`hsl(0 63% 18% / 0.12)`) et réservées aux états surélevés (cartes survolées, modales, bouton WhatsApp flottant et barre de navigation fixe après défilement).

### Shadow Vocabulary
- **Subtle Surface** (`1px 1px 16px -2px hsl(0 63% 18% / 0.06)`): Champs de saisie et cartes éditoriales au repos.
- **Floating Control** (`0 20px 25px -5px rgba(0,0,0,0.18)`): Navigation fixe après scroll, modales et bouton WhatsApp flottant.

### Named Rules
**The Hairline-First Rule.** Structurer les blocs par changement de surface (`#faf8f5` vs `#ffffff`) et bordure `1px` plutôt que par ombres empilées ou cartes imbriquées.

## Shapes

Langage géométrique strictement orthogonal inspiré de la brique maçonnée : **`border-radius: 0px` (`--radius: 0px`) sur absolument tous les composants** (boutons, champs, badges, cartes, modales, calendriers, onglets, barres de progression et notifications).

**Unique exception autorisée :** les portraits circulaires (`rounded-full`) de la sphère 3D interactive des avis voyageurs (`SphereImageGrid`).

## Components

Des composants nets, tactiles et francs : bordures précises, hauteurs confortables (44px) et états de focus toujours visibles.

### Buttons
- **Shape:** Angles droits stricts (`0px`).
- **Primary (`default`):** Fond encre ébène (`#181513`), texte blanc, hauteur `44px` (`px-6`), majuscules `12px–13px` (`tracking-[0.12em]`).
- **Terracotta (`terracotta`):** Fond terre cuite (`#b45309`), texte blanc, réservé à l'action de conversion principale (Vérifier, Réserver, Confirmer).
- **Hover / Focus:** Assombrissement net (`#92400e` ou `#2c2622`) en `200ms` ; anneau de focus visible `2px` couleur `--ring` avec `outline-offset: 2px`.
- **Outline / Ghost / Destructive:** Bordure `1px` `#181513` inversant au survol (`outline`), fond pierre claire (`ghost`), ou carmin (`destructive`).

### Cards / Containers
- **Corner Style:** `0px` (`rounded-none`).
- **Background:** `#ffffff` sur toile `#faf8f5` (ou `#181513` sur toile `#12100e` en section sombre).
- **Shadow Strategy:** Plat avec filet `1px border-stone-200`, légère élévation au survol sur les cartes cliquables.
- **Internal Padding:** `20px`–`32px` (`p-5` à `p-8`).

### Inputs / Fields
- **Style:** Hauteur `44px`, fond `#faf8f5`, bordure `1px` `#d6d3d1`, angles `0px`, placeholder `#57534e` (contraste ≥ 6.6:1).
- **Focus:** Bordure `#b45309` et anneau de focus visible sans masquer le texte.
- **Error:** Message dédié sous le champ avec bordure `1px` rose/carmin et texte `#9f1239` sur `#fff1f2`.

### Navigation
- Barre fixe supérieure transparente sur le hero puis fond nocturne quasi-opaque (`#0c0a09` à 95 %) avec filet inférieur blanc translucide à 10 % au scroll, masquage intelligent au défilement descendant et réapparition au scroll montant.
- Sur desktop (`≥ 768px`) : logo serif `Lwili`, 2 menus déroulants montés à la demande (`L'Hôtel`, `Chambres & Suites`) avec icône `ChevronDown`, liens directs (`Calendrier`, `Services & FAQ`, `Réservation`) et action `Réserver`.
- Sur mobile (`< 768px`) : bouton tiroir `44×44px` ouvrant un panneau plein écran sombre donnant accès à toutes les routes publiques. Aucun lien vers l'administration n'y figure jamais.

### Calendrier Hôtelier (`HotelCalendar` / `comp-542`)
- Grille mensuelle / hebdomadaire / agenda en français (`Lun`–`Dim`, 24h), angles `0px`, filtres par catégorie de chambre et légende colorée partagés entre vue publique anonymisée et vue gérant.

## Do's and Don'ts

### Do:
- **Do** appliquer `0px` (`rounded-none`) sur chaque nouveau composant, bouton, badge, champ et conteneur.
- **Do** maintenir un contraste ≥ 4.5:1 sur tous les textes, compteurs, jours hors-mois et placeholders (utiliser `#57534e` minimum sur fond clair).
- **Do** utiliser `Lora` en romain équilibré (`text-wrap: balance`) pour les titres et `Plus Jakarta Sans` avec `tabular-nums` pour le corps et les chiffres.
- **Do** contraindre les paragraphes descriptifs à `60–68ch` (`max-w-[65ch]`) et garantir une taille plancher ≥ 11px (12px idéal) pour tout texte fonctionnel.
- **Do** réserver des cibles tactiles ≥ 44px et fournir un vrai menu mobile ainsi que des états clavier `:focus-visible`.

### Don't:
- **Don't** ajouter de bordures arrondies (`rounded-md`, `rounded-lg`, `rounded-full`) hors portraits de la sphère 3D.
- **Don't** placer de micro-étiquette / eyebrow chip majuscule au-dessus d'un `<h1>` ou d'un `<h2>` de section.
- **Don't** utiliser `animate-bounce`, des pastilles `animate-pulse` décoratives ou des glyphes Unicode (`↓`, `›`) à la place d'icônes Lucide.
- **Don't** laisser du contenu masqué dans le DOM à `opacity: 0` au repos (monter conditionnellement les menus déroulants et rendre le contenu visible par défaut).
- **Don't** afficher de bouton, lien ou indice vers `/admin` sur une interface publique.
