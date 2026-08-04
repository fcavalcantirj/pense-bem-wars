/**
 * links.ts — every outbound URL on the site, in one place.
 *
 * ⚠ THIS EXISTS BECAUSE THEY HAD ALREADY DRIFTED APART. `REPO` was declared in
 * three files and `BOARD` in two, so changing the board link meant changing it
 * in two places and hoping nobody missed one — and a half-updated link is worse
 * than an old one, because the page then sends different visitors to different
 * products depending on which section they clicked.
 *
 * Anything pointing off this site belongs here.
 */

export const REPO = 'https://github.com/fcavalcantirj/pense-bem-esp32'
export const BOOKS = 'https://datassette.org/livros/pense-bem'
export const COFFEE = 'https://buymeacoffee.com/fcavalcantirj'

/**
 * The exact board this firmware is built for.
 *
 * ⚠ A SPECIFIC ITEM, NOT A SEARCH. This used to be an AliExpress wholesale
 * search for "lilygo t-display esp32", which returns a page of listings — some
 * of them the T-Display **S3**, a different board this firmware does not target.
 * Sending a first-time builder to a search result and hoping they pick the right
 * variant is how someone ends up with hardware that will not run the code.
 */
export const BOARD = 'https://pt.aliexpress.com/item/33050639690.html'
