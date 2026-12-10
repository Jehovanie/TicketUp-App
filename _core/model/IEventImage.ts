/**
 * Image d'un événement (table `event_image` côté API).
 *
 * - `GET /api/events/{id}` : **toutes** les images, triées par `position` ;
 * - listes (`/api/events`, `/search`, `/category/{id}`…) : **au plus une**,
 *   l'image principale (`position` 0).
 *
 * L'API renvoie `path` **sans hôte** (`/<bucket>/events/…`) ; `url` est
 * calculée à la réception par `_config/api/events.ts` :
 * `environment.imageBaseUrl` + `path`. Images publiques en lecture : pas
 * d'expiration, l'URL peut être mise en cache.
 */
export interface IEventImage {
	id: number;
	/** 0 = image principale. */
	position: number;
	/** Clé de l'objet dans le stockage S3. */
	key: string;
	/** Chemin public renvoyé par l'API, sans hôte. */
	path: string;
	/** Calculée côté app : `environment.imageBaseUrl` + `path`. */
	url: string;
	originalName: string;
	mimeType: string;
	/** Taille en octets. */
	size: number;
}
