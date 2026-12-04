import React, { useCallback, useEffect, useState } from "react";
import { ApiError, graphqlRequest } from "../api/client";
import {
  ABOUT_QUERY,
  SETTINGS_QUERY,
  UPDATE_ABOUT_MUTATION,
  UPDATE_SETTINGS_MUTATION,
} from "../api/operations";
import { ImageUploader } from "../components/ImageUploader";
import { RichTextEditor } from "../components/RichTextEditor";
import type {
  About,
  AboutInput,
  GetAboutQuery,
  GetSettingsQuery,
  SettingsInput,
  SiteSettings,
  UpdateAboutMutation,
  UpdateAboutMutationVariables,
  UpdateSettingsMutation,
  UpdateSettingsMutationVariables,
} from "../generated/graphql";

type TabKey = "portada" | "sobre-mi" | "contacto" | "identidad" | "avanzado";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "portada", label: "Portada" },
  { key: "sobre-mi", label: "Sobre mí" },
  { key: "contacto", label: "Contacto" },
  { key: "identidad", label: "Identidad y SEO" },
  { key: "avanzado", label: "Avanzado" },
];

const EMPTY_SETTINGS: SiteSettings = {
  seoTitle: "",
  metaDescription: "",
  logoUrl: "",
  faviconUrl: "",
  latitude: "",
  longitude: "",
  frameText: "",
  availability: "",
  heroTitle: "",
  heroSubtitle: "",
  heroHook: "",
  ctaPrimary: "",
  ctaSecondary: "",
  contactTitle: "",
  contactText: "",
  contactEmail: "",
};

const SETTINGS_KEYS: Array<keyof SettingsInput> = [
  "seoTitle",
  "metaDescription",
  "logoUrl",
  "faviconUrl",
  "latitude",
  "longitude",
  "frameText",
  "availability",
  "heroTitle",
  "heroSubtitle",
  "heroHook",
  "ctaPrimary",
  "ctaSecondary",
  "contactTitle",
  "contactText",
  "contactEmail",
];

const EMPTY_ABOUT: About = {
  paragraphs: [],
  contentHtml: "",
  contentColumns: 1,
  contentAlign: "left",
  photoUrl: "",
  photoAlt: "",
};

function normalizeColumns(value: number): 1 | 2 | 3 {
  return value === 3 ? 3 : value === 2 ? 2 : 1;
}

function normalizeAlign(value: string): "left" | "justify" {
  return value === "justify" ? "justify" : "left";
}

export const ContentView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>("portada");

  const [settingsOriginal, setSettingsOriginal] = useState<SiteSettings>(EMPTY_SETTINGS);
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(EMPTY_SETTINGS);
  const [aboutOriginal, setAboutOriginal] = useState<About>(EMPTY_ABOUT);
  const [aboutForm, setAboutForm] = useState<About>(EMPTY_ABOUT);

  const [paragraphInput, setParagraphInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsData, aboutData] = await Promise.all([
        graphqlRequest<GetSettingsQuery>(SETTINGS_QUERY),
        graphqlRequest<GetAboutQuery>(ABOUT_QUERY),
      ]);
      setSettingsOriginal(settingsData.settings);
      setSettingsForm(settingsData.settings);
      setAboutOriginal(aboutData.about);
      setAboutForm(aboutData.about);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo cargar el contenido de la página."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContent();
  }, [loadContent]);

  const setField = (key: keyof SiteSettings, value: string) => {
    setSettingsForm((prev) => ({ ...prev, [key]: value }));
  };

  const getModifiedSettings = (): SettingsInput => {
    const partial: SettingsInput = {};
    for (const key of SETTINGS_KEYS) {
      if (settingsForm[key] !== settingsOriginal[key]) {
        partial[key] = settingsForm[key];
      }
    }
    return partial;
  };

  const hasAboutChanges = (): boolean =>
    aboutForm.contentHtml !== aboutOriginal.contentHtml ||
    aboutForm.contentColumns !== aboutOriginal.contentColumns ||
    aboutForm.contentAlign !== aboutOriginal.contentAlign ||
    aboutForm.photoUrl !== aboutOriginal.photoUrl ||
    aboutForm.photoAlt !== aboutOriginal.photoAlt ||
    JSON.stringify(aboutForm.paragraphs) !== JSON.stringify(aboutOriginal.paragraphs);

  const buildAboutInput = (): AboutInput => ({
    paragraphs: aboutForm.paragraphs.map((p) => p.trim()).filter(Boolean),
    contentHtml: aboutForm.contentHtml,
    contentColumns: normalizeColumns(aboutForm.contentColumns),
    contentAlign: normalizeAlign(aboutForm.contentAlign),
    photoUrl: aboutForm.photoUrl.trim(),
    photoAlt: aboutForm.photoAlt.trim(),
  });

  const settingsModifiedCount = Object.keys(getModifiedSettings()).length;
  const aboutModified = hasAboutChanges();
  const modifiedCount = settingsModifiedCount + (aboutModified ? 1 : 0);

  const handleAddParagraph = () => {
    const clean = paragraphInput.trim();
    if (!clean) return;
    setAboutForm((prev) => ({ ...prev, paragraphs: [...prev.paragraphs, clean] }));
    setParagraphInput("");
  };

  const handleUpdateParagraph = (index: number, value: string) => {
    setAboutForm((prev) => {
      const next = [...prev.paragraphs];
      next[index] = value;
      return { ...prev, paragraphs: next };
    });
  };

  const handleRemoveParagraph = (index: number) => {
    setAboutForm((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.filter((_, idx) => idx !== index),
    }));
  };

  const handleDiscard = () => {
    setSettingsForm(settingsOriginal);
    setAboutForm(aboutOriginal);
    setFeedback(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const settingsInput = getModifiedSettings();
    const settingsChanged = Object.keys(settingsInput).length > 0;
    const aboutChanged = hasAboutChanges();

    if (!settingsChanged && !aboutChanged) {
      setFeedback("No hay cambios pendientes por guardar.");
      return;
    }

    setSaving(true);
    const saved: string[] = [];
    const failed: string[] = [];

    if (settingsChanged) {
      try {
        const data = await graphqlRequest<
          UpdateSettingsMutation,
          UpdateSettingsMutationVariables
        >(UPDATE_SETTINGS_MUTATION, { input: settingsInput });
        setSettingsOriginal(data.updateSettings);
        setSettingsForm(data.updateSettings);
        saved.push("Portada, contacto e identidad");
      } catch {
        failed.push("Portada, contacto e identidad");
      }
    }

    if (aboutChanged) {
      try {
        const data = await graphqlRequest<
          UpdateAboutMutation,
          UpdateAboutMutationVariables
        >(UPDATE_ABOUT_MUTATION, { input: buildAboutInput() });
        setAboutOriginal(data.updateAbout);
        setAboutForm(data.updateAbout);
        saved.push("Sobre mí");
      } catch {
        failed.push("Sobre mí");
      }
    }

    setSaving(false);

    if (failed.length > 0) {
      const savedNote = saved.length > 0 ? ` Sí se guardó: ${saved.join(", ")}.` : "";
      setError(`No se pudo guardar: ${failed.join(", ")}.${savedNote}`);
    } else {
      setFeedback("Contenido guardado correctamente.");
    }
  };

  return (
    <section className="panel-section" aria-labelledby="content-heading">
      <header className="section-header">
        <div>
          <h2 id="content-heading" className="section-title">
            Contenido de la página
          </h2>
          <p className="section-subtitle">
            Portada, sobre mí, contacto e identidad del sitio en un solo lugar.
          </p>
        </div>
      </header>

      {feedback && (
        <div className="alert alert--success" role="status">
          {feedback}
        </div>
      )}

      {error && (
        <div className="alert alert--error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn btn--small btn--secondary"
            onClick={() => void loadContent()}
          >
            Reintentar
          </button>
        </div>
      )}

      {loading ? (
        <div className="state-box" role="status" aria-live="polite">
          Cargando contenido…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card form-card" noValidate>
          <div className="content-tabs" role="tablist" aria-label="Secciones de contenido">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                id={`content-tab-${tab.key}`}
                aria-selected={activeTab === tab.key}
                aria-controls={`content-panel-${tab.key}`}
                className={`content-tab${
                  activeTab === tab.key ? " content-tab--active" : ""
                }`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id="content-panel-portada"
            aria-labelledby="content-tab-portada"
            className="content-panel"
            hidden={activeTab !== "portada"}
          >
            <fieldset className="form-fieldset">
              <legend className="fieldset-legend">Textos de la portada</legend>

              <div className="field-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="content-heroTitle">
                    Título de la portada
                  </label>
                  <input
                    id="content-heroTitle"
                    type="text"
                    className="field-input"
                    value={settingsForm.heroTitle}
                    onChange={(e) => setField("heroTitle", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="content-heroSubtitle">
                    Subtítulo de la portada
                  </label>
                  <input
                    id="content-heroSubtitle"
                    type="text"
                    className="field-input"
                    value={settingsForm.heroSubtitle}
                    onChange={(e) => setField("heroSubtitle", e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="content-heroHook">
                  Texto de presentación
                </label>
                <input
                  id="content-heroHook"
                  type="text"
                  className="field-input"
                  value={settingsForm.heroHook}
                  onChange={(e) => setField("heroHook", e.target.value)}
                />
              </div>

              <div className="field-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="content-ctaPrimary">
                    Texto del botón principal
                  </label>
                  <input
                    id="content-ctaPrimary"
                    type="text"
                    className="field-input"
                    value={settingsForm.ctaPrimary}
                    onChange={(e) => setField("ctaPrimary", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="content-ctaSecondary">
                    Texto del botón secundario
                  </label>
                  <input
                    id="content-ctaSecondary"
                    type="text"
                    className="field-input"
                    value={settingsForm.ctaSecondary}
                    onChange={(e) => setField("ctaSecondary", e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="content-availability">
                  Etiqueta de disponibilidad
                </label>
                <input
                  id="content-availability"
                  type="text"
                  className="field-input"
                  value={settingsForm.availability}
                  onChange={(e) => setField("availability", e.target.value)}
                />
              </div>
            </fieldset>
          </div>

          <div
            role="tabpanel"
            id="content-panel-sobre-mi"
            aria-labelledby="content-tab-sobre-mi"
            className="content-panel"
            hidden={activeTab !== "sobre-mi"}
          >
            <fieldset className="form-fieldset">
              <legend className="fieldset-legend">Presentación</legend>

              <RichTextEditor
                id="content-about-html"
                label="Contenido enriquecido"
                value={aboutForm.contentHtml}
                onChange={(html) =>
                  setAboutForm((prev) => ({ ...prev, contentHtml: html }))
                }
                minHeight={420}
                helpText="Sanitizado automáticamente por el backend con nh3."
              />

              <div className="field-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="content-about-columns">
                    Columnas del texto
                  </label>
                  <select
                    id="content-about-columns"
                    className="field-select"
                    value={aboutForm.contentColumns}
                    onChange={(e) =>
                      setAboutForm((prev) => ({
                        ...prev,
                        contentColumns: normalizeColumns(Number(e.target.value)),
                      }))
                    }
                  >
                    <option value={1}>1 columna</option>
                    <option value={2}>2 columnas</option>
                    <option value={3}>3 columnas</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="content-about-align">
                    Alineación
                  </label>
                  <select
                    id="content-about-align"
                    className="field-select"
                    value={aboutForm.contentAlign}
                    onChange={(e) =>
                      setAboutForm((prev) => ({
                        ...prev,
                        contentAlign: normalizeAlign(e.target.value),
                      }))
                    }
                  >
                    <option value="left">Izquierda</option>
                    <option value="justify">Justificado</option>
                  </select>
                </div>
              </div>

              <ImageUploader
                idPrefix="content-about-photo"
                label="Fotografía (URL)"
                value={aboutForm.photoUrl}
                onChange={(url) =>
                  setAboutForm((prev) => ({ ...prev, photoUrl: url }))
                }
                altLabel="Texto alternativo de la foto"
                altValue={aboutForm.photoAlt}
                onAltChange={(alt) =>
                  setAboutForm((prev) => ({ ...prev, photoAlt: alt }))
                }
              />
            </fieldset>
          </div>

          <div
            role="tabpanel"
            id="content-panel-contacto"
            aria-labelledby="content-tab-contacto"
            className="content-panel"
            hidden={activeTab !== "contacto"}
          >
            <fieldset className="form-fieldset">
              <legend className="fieldset-legend">Datos de contacto</legend>

              <div className="field-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="content-contactTitle">
                    Título de contacto
                  </label>
                  <input
                    id="content-contactTitle"
                    type="text"
                    className="field-input"
                    value={settingsForm.contactTitle}
                    onChange={(e) => setField("contactTitle", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="content-contactEmail">
                    Email de contacto
                  </label>
                  <input
                    id="content-contactEmail"
                    type="email"
                    className="field-input"
                    value={settingsForm.contactEmail}
                    onChange={(e) => setField("contactEmail", e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="content-contactText">
                  Texto de contacto
                </label>
                <textarea
                  id="content-contactText"
                  className="field-textarea"
                  rows={3}
                  value={settingsForm.contactText}
                  onChange={(e) => setField("contactText", e.target.value)}
                />
              </div>
            </fieldset>
          </div>

          <div
            role="tabpanel"
            id="content-panel-identidad"
            aria-labelledby="content-tab-identidad"
            className="content-panel"
            hidden={activeTab !== "identidad"}
          >
            <fieldset className="form-fieldset">
              <legend className="fieldset-legend">Identidad y SEO</legend>

              <div className="field-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="content-seoTitle">
                    Título SEO (máx. 160)
                  </label>
                  <input
                    id="content-seoTitle"
                    type="text"
                    className="field-input"
                    maxLength={160}
                    value={settingsForm.seoTitle}
                    onChange={(e) => setField("seoTitle", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="content-metaDescription">
                    Meta description (máx. 320)
                  </label>
                  <textarea
                    id="content-metaDescription"
                    className="field-textarea"
                    maxLength={320}
                    rows={2}
                    value={settingsForm.metaDescription}
                    onChange={(e) => setField("metaDescription", e.target.value)}
                  />
                </div>
              </div>

              <ImageUploader
                idPrefix="content-logo"
                label="Logo (URL)"
                value={settingsForm.logoUrl}
                onChange={(url) => setField("logoUrl", url)}
              />

              <ImageUploader
                idPrefix="content-favicon"
                label="Favicon (URL)"
                value={settingsForm.faviconUrl}
                onChange={(url) => setField("faviconUrl", url)}
              />
            </fieldset>
          </div>

          <div
            role="tabpanel"
            id="content-panel-avanzado"
            aria-labelledby="content-tab-avanzado"
            className="content-panel"
            hidden={activeTab !== "avanzado"}
          >
            <fieldset className="form-fieldset">
              <legend className="fieldset-legend">Marco y coordenadas</legend>
              <p className="content-tab-hint">
                Son elementos decorativos de la landing. Normalmente no necesitas
                tocarlos.
              </p>

              <div className="field-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="content-latitude">
                    Latitud
                  </label>
                  <input
                    id="content-latitude"
                    type="text"
                    className="field-input"
                    value={settingsForm.latitude}
                    onChange={(e) => setField("latitude", e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="content-longitude">
                    Longitud
                  </label>
                  <input
                    id="content-longitude"
                    type="text"
                    className="field-input"
                    value={settingsForm.longitude}
                    onChange={(e) => setField("longitude", e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="content-frameText">
                  Texto decorativo del marco
                </label>
                <input
                  id="content-frameText"
                  type="text"
                  className="field-input"
                  value={settingsForm.frameText}
                  onChange={(e) => setField("frameText", e.target.value)}
                />
              </div>
            </fieldset>

            <fieldset className="form-fieldset">
              <legend className="fieldset-legend">Párrafos de respaldo (legado)</legend>
              <p className="content-tab-hint">
                Solo se usan si el contenido enriquecido de “Sobre mí” está vacío.
              </p>

              <div className="field-group">
                <label className="field-label" htmlFor="content-new-paragraph">
                  Añadir párrafo de respaldo
                </label>
                <div className="input-with-action">
                  <input
                    id="content-new-paragraph"
                    type="text"
                    className="field-input"
                    value={paragraphInput}
                    onChange={(e) => setParagraphInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddParagraph();
                      }
                    }}
                    placeholder="Escribe un párrafo y pulsa Añadir"
                  />
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={handleAddParagraph}
                  >
                    Añadir párrafo
                  </button>
                </div>

                {aboutForm.paragraphs.length > 0 && (
                  <div className="stack-list">
                    {aboutForm.paragraphs.map((p, index) => (
                      <div key={index} className="stack-list__item">
                        <span className="mono-badge">P{index + 1}</span>
                        <input
                          type="text"
                          className="field-input"
                          aria-label={`Párrafo ${index + 1}`}
                          value={p}
                          onChange={(e) => handleUpdateParagraph(index, e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn--danger btn--small"
                          onClick={() => handleRemoveParagraph(index)}
                          aria-label={`Eliminar párrafo ${index + 1}`}
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </fieldset>
          </div>

          <div className="form-actions">
            <span className="field-help">
              {modifiedCount > 0
                ? `${modifiedCount} cambio(s) pendiente(s)`
                : "Sin cambios pendientes"}
            </span>
            <button
              type="button"
              className="btn btn--secondary"
              disabled={modifiedCount === 0 || saving}
              onClick={handleDiscard}
            >
              Descartar cambios
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
