import { client } from "./client";
import { IEvent, IEventListItem } from "@/_core/model/IEvent";
import { EventImageVariant } from "@/_core/model/IEventImage";
import { IApiEnvelope, IPaginatedData, IPaginationParams } from "@/_core/model/IApiResponse";
import { environment } from "@/environment/environement";

/**
 * URL affichable d'une image : `environment.imageBaseUrl` + `path`.
 * L'API ne renvoie qu'un chemin sans hôte, l'adresse de MinIO dépendant du
 * client (le téléphone la joint par l'IP du réseau local).
 */
export function imageUrl(path: string, baseUrl: string = environment.imageBaseUrl): string {
	return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

/** Complète chaque image de l'événement avec son `url`, à la réception. */
function withImageUrls<T extends IEventListItem>(event: T): T {
	if (!event?.images?.length) return event;

	return { ...event, images: event.images.map((image) => ({ ...image, url: imageUrl(image.path) })) };
}

/** Plafond imposé par `GetEventsController` : `min(20, max(1, itemsPerPage))`. */
export const EVENTS_MAX_ITEMS_PER_PAGE = 20;

/**
 * `GET /api/events` — liste paginée, triée par `createdAt` DESC.
 *
 * ⚠️ Cet endpoint NE filtre PAS sur `status` : les brouillons (`status = false`,
 * valeur par défaut à la création) sont inclus dans la liste.
 */
export async function getEvents({
	page = 1,
	itemsPerPage = EVENTS_MAX_ITEMS_PER_PAGE,
}: IPaginationParams = {}): Promise<IPaginatedData<IEventListItem>> {
	const response = await client.get<IApiEnvelope<IPaginatedData<IEventListItem>>>("/api/events", {
		query: { page, itemsPerPage: Math.min(itemsPerPage, EVENTS_MAX_ITEMS_PER_PAGE) },
	});

	const data = response.data.data;
	return { ...data, items: data.items.map(withImageUrls) };
}

/**
 * `GET /api/events/{id}` — détail (`events:lists` + `events:details`).
 *
 * `imageVariant` choisit la version des images (défaut côté API : `medium`) :
 * `large` pour l'écran de détail, `medium` pour l'affiche « à la une ».
 *
 * L'identifiant doit être numérique : la route porte `requirements: ['id' => '\d+']`,
 * un id non numérique tombe sur un 404 de routage Symfony (HTML), hors enveloppe.
 */
export async function getEventById(id: number | string, imageVariant?: EventImageVariant): Promise<IEvent> {
	const response = await client.get<IApiEnvelope<IEvent>>(`/api/events/${id}`, {
		query: imageVariant ? { imageVariant } : undefined,
	});
	return withImageUrls(response.data.data);
}
