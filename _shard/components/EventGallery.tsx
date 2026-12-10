import { useState } from "react";
import { View, Text, Image, ScrollView, useWindowDimensions, NativeSyntheticEvent, NativeScrollEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { IEvent } from "@/_core/model/IEvent";
import { IEventImage } from "@/_core/model/IEventImage";
import { displayableImages } from "@/_core/selectors/events";
import { accentOf, coverGradient } from "@/_shard/constants/colors";

interface Props {
	event: IEvent;
	/** Hauteur de la galerie, en points. */
	height?: number;
	/**
	 * Hauteur, en bas de la galerie, recouverte par le contenu de l'écran
	 * (feuille arrondie qui chevauche l'image) : points et compteur se placent
	 * au-dessus.
	 */
	bottomOverlap?: number;
}

/**
 * Écart de proportions au-delà duquel une image n'est plus recadrée pour
 * remplir le cadre (`cover`), mais montrée **entière** (`contain`) sur un fond
 * flou d'elle-même : une affiche en portrait dans un cadre paysage perdrait
 * sinon son titre et ses dates.
 */
const MAX_CROP_RATIO_GAP = 0.2;

/** Une page de la galerie : l'image, recadrée ou entière sur fond flou. */
const GalleryImage = ({
	image,
	title,
	width,
	height,
	onError,
}: {
	image: IEventImage;
	title: string;
	width: number;
	height: number;
	onError: () => void;
}) => {
	const imageRatio = image.width > 0 && image.height > 0 ? image.width / image.height : width / height;
	const frameRatio = width / height;
	const crop = Math.abs(imageRatio - frameRatio) / frameRatio <= MAX_CROP_RATIO_GAP;

	if (crop) {
		return (
			<Image
				source={{ uri: image.url }}
				resizeMode="cover"
				accessibilityLabel={`${title} — ${image.originalName}`}
				onError={onError}
				style={{ width, height }}
			/>
		);
	}

	return (
		<View style={{ width, height }}>
			{/* Fond : la même image, floutée et assombrie, pour habiller les bandes. */}
			<Image
				source={{ uri: image.url }}
				resizeMode="cover"
				blurRadius={28}
				onError={onError}
				style={{ position: "absolute", width, height }}
			/>
			<View className="absolute top-0 left-0 right-0 bottom-0 bg-black/35" />
			<Image
				source={{ uri: image.url }}
				resizeMode="contain"
				accessibilityLabel={`${title} — ${image.originalName}`}
				style={{ width, height }}
			/>
		</View>
	);
};

/** Pochette générée (couleur de catégorie, anneau, initiale) : fond de chaque page. */
const GeneratedCover = ({ accent, initial }: { accent: string; initial: string }) => (
	<View className="absolute top-0 left-0 right-0 bottom-0 overflow-hidden">
		<LinearGradient
			colors={coverGradient(accent)}
			start={{ x: 0, y: 0 }}
			end={{ x: 1, y: 1 }}
			style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
		/>
		<View
			className="absolute -right-14 -top-16 size-60 rounded-full border"
			style={{ borderColor: "rgba(255,255,255,0.16)" }}
		/>
		<Text
			className="absolute -bottom-10 -left-1 font-poppins-extrabold text-[220px]"
			style={{ color: "rgba(255,255,255,0.13)" }}
		>
			{initial}
		</Text>
	</View>
);

/**
 * Galerie du détail : **toutes** les images de l'événement (`GET /api/events/{id}`
 * les renvoie toutes, 3 au plus — l'écran les demande en version `large`), qu'on fait défiler horizontalement, page par
 * page. Points et compteur indiquent la position.
 *
 * Sans image — ou pour une image qui ne charge pas (MinIO injoignable,
 * `imageBaseUrl` mal réglée) — on affiche la pochette générée à
 * partir de la couleur de la catégorie, comme sur les cartes : jamais de photo
 * de remplacement qui passerait pour celle de l'événement.
 *
 * Les éléments posés par-dessus (retour, catégorie…) restent à la charge de
 * l'écran : la galerie remplit simplement son conteneur.
 */
const EventGallery = ({ event, height = 320, bottomOverlap = 0 }: Props) => {
	const { width } = useWindowDimensions();
	const images = displayableImages(event);
	const [index, setIndex] = useState(0);
	const [failed, setFailed] = useState<Set<number>>(() => new Set());

	const accent = accentOf(event.category?.color);
	const initial = (event.title ?? "?").trim().charAt(0).toUpperCase();

	const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
		const page = Math.round(e.nativeEvent.contentOffset.x / Math.max(width, 1));
		if (page !== index) setIndex(page);
	};

	if (images.length === 0) {
		return (
			<View style={{ width, height }}>
				<GeneratedCover accent={accent} initial={initial} />
			</View>
		);
	}

	return (
		<View style={{ width, height }}>
			<ScrollView
				horizontal
				pagingEnabled
				showsHorizontalScrollIndicator={false}
				onScroll={onScroll}
				scrollEventThrottle={16}
				scrollEnabled={images.length > 1}
			>
				{images.map((image) => (
					<View key={image.id} style={{ width, height }}>
						<GeneratedCover accent={accent} initial={initial} />
						{image.url && !failed.has(image.id) && (
							<GalleryImage
								image={image}
								title={event.title}
								width={width}
								height={height}
								onError={() => setFailed((current) => new Set(current).add(image.id))}
							/>
						)}
					</View>
				))}
			</ScrollView>

			{images.length > 1 && (
				<View
					pointerEvents="none"
					className="absolute left-0 right-0 flex-row items-center justify-center"
					style={{ bottom: bottomOverlap + 16 }}
				>
					{images.map((image, i) => (
						<View
							key={image.id}
							className={`mx-1 h-1.5 rounded-full ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/50"}`}
						/>
					))}

					<View className="absolute right-4 rounded-full bg-black/55 px-2.5 py-1">
						<Text className="font-poppins-semibold text-[11px] text-white">
							{index + 1}/{images.length}
						</Text>
					</View>
				</View>
			)}
		</View>
	);
};

export default EventGallery;
