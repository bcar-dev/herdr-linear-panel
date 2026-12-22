import { div } from "gpui-kit";
import { v_flex, TextView } from "gpui-base";
import { ElementRole } from "../herdr-names.js";
import { openLink } from "../tracker.js";
import { HEADING_SIZES_PX, TEXT_SIZE_PX, imagesAsLinks, markdownBlocks } from "../lib/markdown.js";
import { Space } from "../style.js";

const HEADING_GAP_BOTTOM_PX = Space.XS;
const HEADING_GAP_TOP_PX = 10;

/**
 * Draws a Markdown text the way the issue page shows it. The text between headings goes in a TextView. Each heading
 * gets its own TextView with a size from HEADING_SIZES_PX, because a TextView draws every heading nearly as small as
 * the text. HTML shows as plain text, so a tag cannot hide text that Start would send the agent.
 * @param {string} id
 * @param {string} markdown
 * @param {boolean} [selectable]
 */
export function markdownView(id, markdown, selectable = false) {
  const textView = (/** @type {string} */ key, /** @type {string} */ text) => {
    const view = TextView.markdown(key, text)
      .raw_html(false)
      .on_link_click((url) => { openLink(url); });
    return selectable ? view.selectable() : view;
  };
  return v_flex()
    .w_full()
    .children(markdownBlocks(imagesAsLinks(markdown))
      .map((block, index) => {
        const key = index === 0 ? id : `${id}-${index}`;
        if ("markdown" in block) {
          return div()
            .w_full()
            .child(textView(key, block.markdown)
              .text_size(TEXT_SIZE_PX));
        }
        const { level, text } = block.heading;
        return div()
          .pt(index === 0 ? 0 : HEADING_GAP_TOP_PX)
          .pb(HEADING_GAP_BOTTOM_PX)
          .role(ElementRole.HEADING)
          .child(textView(key, text)
            .text_size(HEADING_SIZES_PX[/** @type {keyof typeof HEADING_SIZES_PX} */ (level)])
            .font_bold());
      }));
}
