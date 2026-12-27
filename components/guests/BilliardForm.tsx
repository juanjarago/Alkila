"use client";

import Script from "next/script";
import { useRef } from "react";

const DELIVERY_FORM_ID = "263094791480060";
export const BILLIARD_FORM_URL = `https://form.jotform.com/${DELIVERY_FORM_ID}`;

type JotformWindow = Window & {
  jotformEmbedHandler?: (selector: string, origin: string) => void;
};

export function BilliardForm({
  formId = DELIVERY_FORM_ID,
  title = "Billar de Los Cucús · Acta de entrega",
  linkLabel = "Abrir el acta de entrega en otra pestaña",
}: {
  formId?: string;
  title?: string;
  linkLabel?: string;
}) {
  const initialized = useRef(false);
  const formUrl = `https://form.jotform.com/${formId}`;
  const frameId = `JotFormIFrame-${formId}`;

  function initializeEmbed() {
    const handler = (window as JotformWindow).jotformEmbedHandler;
    if (!initialized.current && handler) {
      handler(`iframe[id='${frameId}']`, "https://form.jotform.com/");
      initialized.current = true;
    }
  }

  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-[#C6C0B1] bg-white shadow-sm sm:rounded-3xl">
        <iframe
          id={frameId}
          title={title}
          src={`${formUrl}?isIframeEmbed=1`}
          allow="camera"
          scrolling="yes"
          className="block h-[75vh] min-h-[34rem] w-full border-0"
        />
      </div>
      <Script
        id={`jotform-embed-handler-${formId}`}
        src="https://cdn.jotfor.ms/s/umd/latest/for-form-embed-handler.js"
        strategy="afterInteractive"
        onLoad={initializeEmbed}
        onReady={initializeEmbed}
      />
      <a
        href={formUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[#214636] underline underline-offset-4"
      >
        {linkLabel}
      </a>
    </>
  );
}
