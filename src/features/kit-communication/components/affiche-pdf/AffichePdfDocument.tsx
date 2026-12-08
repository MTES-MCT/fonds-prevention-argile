import { Document, Image as PdfImage, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

import { HAUTEUR_BANDEAU_AFFICHE } from "../../domain/affiches";
import { miseEnPageBandeau, PAGE_AFFICHE, type BandeauAffiche } from "../../domain/bandeau-affiche";

const HAUTEUR_BANDEAU = PAGE_AFFICHE.hauteur * HAUTEUR_BANDEAU_AFFICHE;
const BLANC = "#ffffff";

const styles = StyleSheet.create({
  affiche: { position: "relative", width: PAGE_AFFICHE.largeur, height: PAGE_AFFICHE.hauteur },
  fond: { position: "absolute", top: 0, left: 0, width: PAGE_AFFICHE.largeur, height: PAGE_AFFICHE.hauteur },
  bandeau: {
    position: "absolute",
    left: 0,
    bottom: 0,
    width: PAGE_AFFICHE.largeur,
    height: HAUTEUR_BANDEAU,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  textes: { flexGrow: 1, alignItems: "center" },
  texte: { fontFamily: "Helvetica-Bold", color: BLANC, textTransform: "uppercase", textAlign: "center" },
  cadreLogo: {
    height: HAUTEUR_BANDEAU * 0.72,
    padding: 5,
    borderRadius: 6,
    backgroundColor: BLANC,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: "100%", height: "100%", objectFit: "contain" },
});

export interface AffichePdfProps {
  /** Adresses absolues : le rendu PDF ne résout pas un chemin relatif à la page. */
  fond: string;
  bandeau: BandeauAffiche;
  titre: string;
}

/** Affiche générique en pleine page, et le bandeau du bas écrit par-dessus pour la structure du territoire. */
export function AffichePdfDocument({ fond, bandeau, titre }: AffichePdfProps) {
  const mise = miseEnPageBandeau(bandeau);

  return (
    <Document title={titre} language="fr">
      <Page size={[PAGE_AFFICHE.largeur, PAGE_AFFICHE.hauteur]}>
        {/* Un seul bloc insécable : posé à part, le bandeau partait sur une seconde page. */}
        <View style={styles.affiche} wrap={false}>
          <PdfImage src={fond} style={styles.fond} />
          <View style={[styles.bandeau, { paddingHorizontal: mise.marge }]}>
            <View style={styles.textes}>
              <Text style={[styles.texte, { fontSize: mise.tailleTitre }]}>{bandeau.titre}</Text>
              <Text style={[styles.texte, { fontSize: mise.tailleContact, marginTop: 5 }]}>{bandeau.contact}</Text>
            </View>
            {bandeau.logo && (
              <View style={[styles.cadreLogo, { width: mise.largeurLogo, marginLeft: mise.espaceLogo }]}>
                <PdfImage src={bandeau.logo} style={styles.logo} />
              </View>
            )}
          </View>
        </View>
      </Page>
    </Document>
  );
}
