/**
 * Image d'un événement (table `event_image` côté API).
 *
 * L'API ne renvoie jamais l'original envoyé, mais une **version WebP
 * optimisée**, adaptée à l'écran :
 * - listes (`/api/events`, `/search`, `/category/{id}`…) : **au plus une**
 *   image, la principale (`position` 0), en `thumbnail` (150 × 150, recadrée) ;
 * - `GET /api/events/{id}` : **toutes** les images, triées par `position`,
 *   en `medium` (≤ 800 × 800).
 *
 * L'API renvoie `path` **sans hôte** (`/<bucket>/events/…`) ; `url` est
 * calculée à la réception par `_config/api/events.ts` :
 * `environment.imageBaseUrl` + `path`. Images publiques en lecture : pas
 * d'expiration, l'URL peut être mise en cache.
 */
export type EventImageVariant = "thumbnail" | "medium" | "large";

export interface IEventImage {
	id: number;
	/** 0 = image principale. */
	position: number;
	/** Version renvoyée : `thumbnail` dans les listes, `medium` dans le détail. */
	variant: EventImageVariant;
	/** Chemin public renvoyé par l'API, sans hôte. */
	path: string;
	/** Calculée côté app : `environment.imageBaseUrl` + `path`. */
	url: string;
	/** Dimensions réelles de la version, en pixels. */
	width: number;
	height: number;
	/** Nom du fichier envoyé (libellé d'accessibilité). */
	originalName: string;
}
