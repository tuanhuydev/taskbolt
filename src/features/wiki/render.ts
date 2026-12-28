import { extractToc, markdownToOdx, type OdxDocument, type TocItem } from "@tuanhuydev/odx-render";
import { renderToHtml } from "@tuanhuydev/odx-render/html";
import type { WikiContentFormat } from "@/shared/types/wiki";

export interface RenderedWiki {
  html: string;
  toc: TocItem[];
  error: boolean;
}

/**
 * Renders wiki content with the shared odx engine. The HTML is escaped and
 * URL-allowlisted by the engine, so it is safe to bind with v-html.
 */
export function renderWikiContent(content: string, format: WikiContentFormat): RenderedWiki {
  try {
    const doc: OdxDocument =
      format === "odx" ? (JSON.parse(content) as OdxDocument) : markdownToOdx(content);
    return {
      html: renderToHtml(doc, {
        linkTarget: "_blank",
        // Written in the block editor: blank lines count, as they do there.
        blankLines: format === "odx",
      }),
      toc: extractToc(doc),
      error: false,
    };
  } catch (error) {
    console.error("Failed to render wiki content:", error);
    return { html: "", toc: [], error: true };
  }
}
