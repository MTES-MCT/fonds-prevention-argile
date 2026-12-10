import { pdf } from "@react-pdf/renderer";

import { AffichePdfDocument, type AffichePdfProps } from "./AffichePdfDocument";

/** Seul point d'entrée vers `@react-pdf/renderer` (~256 Ko gzip) : à importer à la demande, au clic. */
export function genererAffichePdf(props: AffichePdfProps): Promise<Blob> {
  return pdf(<AffichePdfDocument {...props} />).toBlob();
}
