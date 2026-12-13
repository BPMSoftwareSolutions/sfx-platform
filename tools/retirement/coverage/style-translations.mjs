// @ts-check
/**
 * Where the platform draws a design's surface in another form, the selectors its stylesheet stands as (tools/coverage/styles.mjs reads them).
 * Each translation is the design's selector rewritten in order, with why: the values still stand value for value under the selector it
 * becomes, and a class it needs must still be drawn. A translation only names where a rule lands; it never excuses a value.
 *
 * @type {Record<string, { from: RegExp, to: string, why: string }[]>}
 */
export const TRANSLATIONS = {
  /*
   * The capability foundation design's Lifecycle is an overlay over the catalogue (#lc, its dialog #lc-dialog, its tip #lc-tip, its tab
   * #lc-tab). The platform draws it as the API catalogue's view `?view=lifecycle` (api-catalogue/js/lifecycle-draw.js): the overlay is the
   * view's stage, its scroll is the stage itself, and its dialog is drawn in the stage. Its parts carry the page's `lc-` prefix, since the
   * catalogue's own classes (a drawing, a tree, a guide) share the page's surface.
   */
  'capability-foundation/styles/lifecycle.css': [
    { from: /:is\(#lc,\s*#lc-dialog\)/g, to: '.stage.v-lifecycle', why: 'the dialog is drawn in the view\'s stage, so a rule for both is the stage\'s' },
    { from: /#lc-dialog(?![\w-])/g, to: '.stage.v-lifecycle .lc-dialog', why: 'the dialog is the view\'s section .lc-dialog' },
    { from: /#lc-tip(?![\w-])/g, to: '.wb-surface:has(.stage.v-lifecycle) > .pop-float', why: 'what a part says on hover is the page\'s popup while the view is open' },
    { from: /body:has\(#lc-tab\)/g, to: '.wb-surface:has([data-t="view:lifecycle"])', why: 'the Lifecycle\'s tab is its segment of the page\'s view bar' },
    { from: /#lc \.scroll > header(?![\w-])/g, to: '.stage.v-lifecycle .lc-head', why: 'the view\'s head is its header .lc-head' },
    { from: /#lc \.scroll(?![\w-])/g, to: '.stage.v-lifecycle.has-below', why: 'the overlay\'s one scroll is the view\'s stage' },
    { from: /#lc aside(?![\w-])/g, to: '.stage.v-lifecycle .lc-lens', why: 'the lens is the view\'s aside .lc-lens' },
    { from: /#lc(?![\w-])/g, to: '.stage.v-lifecycle', why: 'the overlay is the view\'s stage' },
    { from: /\.(drawing|guides|guide|tiles|providers|provider|branch|need|tree|lane|related|context|boundary|observation|links|turn|answer|fact)(?![\w-])/g, to: '.lc-$1', why: 'the view\'s parts carry the page\'s lc- prefix' },
    { from: /\.(folded|invocations|expanded)(?![\w-])/g, to: '.is-$1', why: 'a drawing\'s state is an is- class, as every state the page draws' },
    { from: /\.tool(?![\w-])/g, to: '.icon-only', why: 'a tool is the page\'s icon-only button' },
    { from: /\[data-lc='([^']+)'\]/g, to: "[data-t='$1']", why: 'a part is named by its data-t, as every part the page draws' },
  ],
};
