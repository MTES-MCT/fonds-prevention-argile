import Image from "next/image";
import Link from "next/link";

import { KIT_COLLECTIVITES_URL } from "@/features/kit-communication/domain/kit-routes";

import content from "../content/content.json";

export default function CollectivitesSection() {
  const { collectivites_section: section } = content;

  return (
    <section id="collectivites" className="fr-container-fluid fr-pb-10w section-anchor">
      <div className="fr-container">
        <div className="md:flex border border-(--border-default-grey) bg-(--background-default-grey)">
          <div className="fr-p-3w fr-p-md-6w md:w-7/12">
            <p className="fr-badge fr-badge--blue-ecume fr-mb-3w">{section.tag}</p>
            <h2 className="fr-h3">
              {section.title_question}
              <br />
              {section.title}
            </h2>
            <p className="fr-text--lg">{section.text}</p>
            <Link
              className="fr-btn fr-btn--secondary fr-icon-arrow-right-line fr-btn--icon-right"
              href={KIT_COLLECTIVITES_URL}>
              {section.cta_label}
            </Link>
          </div>
          <div className="relative h-56 md:h-auto md:w-5/12">
            <Image
              src={section.image_src}
              alt=""
              fill
              sizes="(min-width: 48em) 42vw, 100vw"
              className="object-cover object-left-top"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
