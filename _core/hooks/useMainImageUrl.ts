import { useEffect, useState } from "react";

import { getEventById } from "@/_config/api/events";
import { IEventListItem } from "@/_core/model/IEvent";
import { EventImageVariant } from "@/_core/model/IEventImage";
import { mainImageUrl } from "@/_core/selectors/events";

/**
 * URL de l'image principale d'un événement dans une **autre version** que
 * celle des listes (`thumbnail` 150 × 150), ex. `medium` pour l'affiche
 * « à la une », pleine largeur.
 *
 * Les listes n'envoient que la miniature : on relit le détail de ce seul
 * événement avec `?imageVariant=`. Rien n'est demandé si l'événement n'a pas
 * d'image. `null` tant que la réponse n'est pas là (ou en cas d'échec) :
 * l'appelant garde alors la miniature, qui sert d'aperçu.
 */
export function useMainImageUrl(event: IEventListItem | undefined, variant: EventImageVariant): string | null {
	const [url, setUrl] = useState<string | null>(null);
	const id = event?.id;
	const hasImage = !!event && mainImageUrl(event) !== null;

	useEffect(() => {
		setUrl(null);
		if (id == null || !hasImage) return;

		let cancelled = false;
		getEventById(id, variant)
			.then((detail) => {
				if (!cancelled) setUrl(mainImageUrl(detail));
			})
			.catch((err) => console.warn(`[useMainImageUrl] image ${variant} de l'événement ${id}`, err));

		return () => {
			cancelled = true;
		};
	}, [id, hasImage, variant]);

	return url;
}
