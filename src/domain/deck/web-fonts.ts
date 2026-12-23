/** Google Fonts a deck names itself (`headingFont`, `bodyFont`), besides the built-in pairs. */

/** Offered in the brand kit; any other Google Font name can be typed. */
export const POPULAR_FONTS = ["Inter", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Nunito", "Raleway", "Work Sans", "DM Sans", "Manrope", "Plus Jakarta Sans", "Source Sans 3", "Outfit", "Sora", "Playfair Display", "Merriweather", "Lora", "DM Serif Display", "Bebas Neue"];

/** A usable font name, or "" (names go into CSS and a web address). */
export const cleanFont = (name: string | undefined) => (name && /^[A-Za-z0-9][A-Za-z0-9 ]{0,39}$/.test(name.trim()) ? name.trim() : "");

export const googleFontUrl = (name: string) => `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, "+")}:wght@400;500;600;700&display=swap`;
/** Fonts with a single weight have no 500–700, and Google refuses the request above for them. */
export const googleFontUrlPlain = (name: string) => `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, "+")}&display=swap`;
