export const environment = {
	production: false,
	apiUrl: "http://192.168.1.132:8080",
	/**
	 * Adresse de MinIO vue par le téléphone, concaténée au `path` des images
	 * renvoyé par l'API. L'IP LAN de la machine MinIO, jamais « localhost »
	 * (sur un téléphone, localhost désigne le téléphone). Sans slash final.
	 */
	imageBaseUrl: "http://192.168.1.132:9000",
};
