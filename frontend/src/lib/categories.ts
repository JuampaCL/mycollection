import type { CollectionCategory } from "@/lib/types";

export interface CategoryMeta {
  value: CollectionCategory;
  label: string;
  shortLabel: string;
  badgeClass: string;
  creatorLabel: string;
  creatorPlaceholder: string;
  brandLabel: string;
  brandPlaceholder: string;
  modelLabel: string;
  modelPlaceholder: string;
  titlePlaceholder: string;
  extraFields: { key: string; label: string; placeholder: string }[];
}

export const CATEGORIES: CategoryMeta[] = [
  {
    value: "vinyl",
    label: "Vinilos",
    shortLabel: "Vinilos",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-200",
    creatorLabel: "Artista / Banda",
    creatorPlaceholder: "Ej. Charly García, Pink Floyd",
    brandLabel: "Sello discográfico",
    brandPlaceholder: "Ej. SG Discos, Harvest",
    modelLabel: "Edición / Prensado",
    modelPlaceholder: "Ej. LP 180g, 50th Anniversary",
    titlePlaceholder: "Ej. Clics Modernos",
    extraFields: [
      { key: "RPM", label: "Velocidad (RPM)", placeholder: "33 RPM / 45 RPM" },
      { key: "Color", label: "Color del vinilo", placeholder: "Negro / Splatter / Transparente" },
    ],
  },
  {
    value: "books",
    label: "Libros",
    shortLabel: "Libros",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
    creatorLabel: "Autor / Autora",
    creatorPlaceholder: "Ej. Frank Herbert, Ursula K. Le Guin",
    brandLabel: "Editorial",
    brandPlaceholder: "Ej. Minotauro, Nova, Debolsillo",
    modelLabel: "Edición / ISBN",
    modelPlaceholder: "Ej. Tapa dura ilustrada, 978-...",
    titlePlaceholder: "Ej. Dune",
    extraFields: [
      { key: "Idioma", label: "Idioma", placeholder: "Español / Inglés" },
      { key: "Formato", label: "Encuadernación", placeholder: "Tapa dura / Rústica" },
    ],
  },
  {
    value: "cds",
    label: "CDs",
    shortLabel: "CDs",
    badgeClass: "bg-sky-100 text-sky-900 border-sky-200",
    creatorLabel: "Artista / Banda",
    creatorPlaceholder: "Ej. Soda Stereo",
    brandLabel: "Sello discográfico",
    brandPlaceholder: "Ej. Sony Music, Columbia",
    modelLabel: "Edición / Caja",
    modelPlaceholder: "Ej. Digipak, Doble CD, Remaster",
    titlePlaceholder: "Ej. Canción Animal",
    extraFields: [
      { key: "Discos", label: "Cantidad de discos", placeholder: "1 CD / 2 CDs" },
      { key: "País", label: "País de edición", placeholder: "Argentina / Japón / USA" },
    ],
  },
  {
    value: "stickers",
    label: "Figuritas / Cromos",
    shortLabel: "Figuritas",
    badgeClass: "bg-rose-100 text-rose-900 border-rose-200",
    creatorLabel: "Álbum / Colección",
    creatorPlaceholder: "Ej. Mundial Qatar 2022, Pokémon Base",
    brandLabel: "Marca / Editorial",
    brandPlaceholder: "Ej. Panini, Topps",
    modelLabel: "Número / Variante",
    modelPlaceholder: "Ej. ARG 19, Holo Foil",
    titlePlaceholder: "Ej. Lionel Messi #19",
    extraFields: [
      { key: "Tipo", label: "Tipo", placeholder: "Común / Brillante / Dorada" },
      { key: "Estado", label: "En álbum / Suelta", placeholder: "Suelta en folio" },
    ],
  },
  {
    value: "video_games",
    label: "Videojuegos",
    shortLabel: "Videojuegos",
    badgeClass: "bg-indigo-100 text-indigo-900 border-indigo-200",
    creatorLabel: "Estudio / Publisher",
    creatorPlaceholder: "Ej. Nintendo, FromSoftware",
    brandLabel: "Plataforma / Consola",
    brandPlaceholder: "Ej. Nintendo Switch, PS5, PC",
    modelLabel: "Edición / Región",
    modelPlaceholder: "Ej. Física Estándar, Coleccionista",
    titlePlaceholder: "Ej. Zelda: Tears of the Kingdom",
    extraFields: [
      { key: "Formato", label: "Formato", placeholder: "Físico en caja / Solo cartucho" },
      { key: "Región", label: "Región", placeholder: "NTSC / PAL / Region Free" },
    ],
  },
  {
    value: "board_games",
    label: "Juegos de Mesa",
    shortLabel: "Juegos de mesa",
    badgeClass: "bg-orange-100 text-orange-900 border-orange-200",
    creatorLabel: "Diseñador",
    creatorPlaceholder: "Ej. Klaus Teuber, Elizabeth Hargrave",
    brandLabel: "Editorial",
    brandPlaceholder: "Ej. Devir, Asmodee, Maldito Games",
    modelLabel: "Edición / Expansión",
    modelPlaceholder: "Ej. Juego Base, Expansión Ciudades",
    titlePlaceholder: "Ej. Catan / Wingspan",
    extraFields: [
      { key: "Idioma", label: "Idioma", placeholder: "Español / Independiente del idioma" },
      { key: "Jugadores", label: "Jugadores", placeholder: "2-4 jugadores" },
    ],
  },
  {
    value: "comics",
    label: "Cómics y Manga",
    shortLabel: "Cómics",
    badgeClass: "bg-purple-100 text-purple-900 border-purple-200",
    creatorLabel: "Guionista / Mangaka",
    creatorPlaceholder: "Ej. Alan Moore, Naoki Urasawa",
    brandLabel: "Editorial",
    brandPlaceholder: "Ej. Ivrea, Ovni Press, ECC",
    modelLabel: "Tomo / Número",
    modelPlaceholder: "Ej. Tomo 01, Edición Integral",
    titlePlaceholder: "Ej. Watchmen / Monster #1",
    extraFields: [
      { key: "Formato", label: "Formato", placeholder: "Tankōbon / Kanzenban / Grapa" },
      { key: "Idioma", label: "Idioma", placeholder: "Español / Japonés" },
    ],
  },
  {
    value: "figures",
    label: "Figuras y Coleccionables",
    shortLabel: "Figuras",
    badgeClass: "bg-teal-100 text-teal-900 border-teal-200",
    creatorLabel: "Personaje / Serie",
    creatorPlaceholder: "Ej. Darth Vader, Goku, Spider-Man",
    brandLabel: "Marca / Fabricante",
    brandPlaceholder: "Ej. Bandai SH Figuarts, Funko, LEGO",
    modelLabel: "Modelo / Serie / Escala",
    modelPlaceholder: "Ej. #421, Escala 1/6, Set 75192",
    titlePlaceholder: "Ej. Darth Vader Bespin",
    extraFields: [
      { key: "Caja", label: "Caja original", placeholder: "Sellada / Con caja / Loose" },
      { key: "Escala", label: "Tamaño / Escala", placeholder: "15 cm / 1:12" },
    ],
  },
  {
    value: "movies",
    label: "Películas y Series",
    shortLabel: "Películas",
    badgeClass: "bg-stone-200 text-stone-900 border-stone-300",
    creatorLabel: "Director / Creador",
    creatorPlaceholder: "Ej. Denis Villeneuve, Studio Ghibli",
    brandLabel: "Distribuidora",
    brandPlaceholder: "Ej. Criterion, Warner Bros",
    modelLabel: "Formato / Edición",
    modelPlaceholder: "Ej. 4K UHD Steelbook, Blu-ray",
    titlePlaceholder: "Ej. Blade Runner 2049",
    extraFields: [
      { key: "Formato", label: "Soporte", placeholder: "4K UHD / Blu-ray / DVD" },
      { key: "Zona", label: "Región", placeholder: "Región A / Free" },
    ],
  },
  {
    value: "other",
    label: "Otros coleccionables",
    shortLabel: "Otros",
    badgeClass: "bg-neutral-100 text-neutral-800 border-neutral-200",
    creatorLabel: "Creador / Origen",
    creatorPlaceholder: "Ej. Autor, artista o procedencia",
    brandLabel: "Marca / Fabricante",
    brandPlaceholder: "Ej. Marca o fabricante",
    modelLabel: "Modelo / Edición",
    modelPlaceholder: "Ej. Modelo, número o variante",
    titlePlaceholder: "Ej. Nombre del artículo",
    extraFields: [
      { key: "Detalle", label: "Detalle clave", placeholder: "Color, tamaño o material" },
    ],
  },
];

export const CATEGORY_MAP: Record<CollectionCategory, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c])
) as Record<CollectionCategory, CategoryMeta>;

export function getCategoryMeta(
  category: string,
  customLabel?: string | null
): CategoryMeta & { displayLabel: string } {
  const base = CATEGORY_MAP[category as CollectionCategory] ?? CATEGORY_MAP.other;
  const displayLabel =
    category === "other" && customLabel?.trim() ? customLabel.trim() : base.label;
  return { ...base, displayLabel };
}

export const CONDITION_OPTIONS = [
  { value: "", label: "Sin especificar" },
  { value: "sealed", label: "Nuevo / Sellado" },
  { value: "mint", label: "Impecable (Mint)" },
  { value: "near_mint", label: "Casi nuevo (Near Mint)" },
  { value: "good", label: "Muy bueno" },
  { value: "fair", label: "Usado / Con detalles" },
];

export function formatConditionLabel(condition: string | null | undefined): string | null {
  if (!condition) return null;
  const found = CONDITION_OPTIONS.find((opt) => opt.value === condition);
  return found ? found.label : condition;
}
