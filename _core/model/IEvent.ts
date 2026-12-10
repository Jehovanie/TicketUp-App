import { ICategory } from "./ICategory";
import { IEventLocation } from "./IEventLocation";
import { ITicketType } from "./ITicketType";
import { IOrganizer } from "./IOrganizer";
import { IEventImage } from "./IEventImage";

/**
 * Événement tel que sérialisé par le groupe `events:lists`.
 *
 * Forme renvoyée par : `GET /api/events`, `GET /api/events/me`,
 * `GET /api/events/search`, `GET /api/events/category/{categoryId}`.
 *
 * ⚠️ Ni `description`, ni `organizer`, ni les timestamps ne sont présents ici.
 * `images` ne contient qu'**au plus une** image : la principale.
 */
export interface IEventListItem {
	id: number;
	title: string;
	startedAt: string;
	endAt: string;
	status: boolean;
	category: ICategory;
	location: IEventLocation;
	ticket_type: ITicketType[];
	/** Au plus une image dans les listes : la principale (`position` 0), version `thumbnail` 150 × 150. */
	images?: IEventImage[];
}

/**
 * Événement détaillé : groupes `events:lists` + `events:details`.
 * Forme renvoyée par `GET /api/events/{id}` uniquement.
 */
export interface IEvent extends IEventListItem {
	description: string;
	/** Relation nullable en base (`Event::$organizer` peut être null). */
	organizer: IOrganizer | null;
	/** Dans le détail : **toutes** les images (0 à 3), triées par position, version `medium` ≤ 800 × 800. */
	images?: IEventImage[];
}
