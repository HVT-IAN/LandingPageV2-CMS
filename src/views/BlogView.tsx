import React, { useCallback, useEffect, useState } from "react";
import { ApiError, graphqlRequest } from "../api/client";
import {
  BLOG_POSTS_ADMIN_QUERY,
  CREATE_BLOG_POST_MUTATION,
  DELETE_BLOG_POST_MUTATION,
  PUBLISH_BLOG_POST_MUTATION,
  UPDATE_BLOG_POST_MUTATION,
} from "../api/operations";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { RichTextEditor } from "../components/RichTextEditor";
import type {
  BlogPost,
  BlogPostCreateInput,
  BlogPostUpdateInput,
  CreateBlogPostMutation,
  CreateBlogPostMutationVariables,
  DeleteBlogPostMutation,
  DeleteBlogPostMutationVariables,
  GetBlogPostsAdminQuery,
  PublishBlogPostMutation,
  PublishBlogPostMutationVariables,
  UpdateBlogPostMutation,
  UpdateBlogPostMutationVariables,
} from "../generated/graphql";
import "./blog.css";

export interface BlogViewProps {
  initialPostId?: number | "new" | null;
  onNavigatePost?: (postId: number | "new" | null) => void;
}

interface BlogFormState {
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  dateLabel: string;
  tagsText: string;
  published: boolean;
}

const EMPTY_FORM: BlogFormState = {
  title: "",
  slug: "",
  excerpt: "",
  contentHtml: "",
  dateLabel: "",
  tagsText: "",
  published: false,
};

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function parseTags(tagsText: string): string[] {
  return tagsText
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

function postToForm(post: BlogPost): BlogFormState {
  return {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    contentHtml: post.contentHtml,
    dateLabel: post.dateLabel,
    tagsText: post.tags.join(", "),
    published: post.published,
  };
}

export const BlogView: React.FC<BlogViewProps> = ({
  initialPostId = null,
  onNavigatePost,
}) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<number | "new" | null>(initialPostId);
  const [form, setForm] = useState<BlogFormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await graphqlRequest<GetBlogPostsAdminQuery>(BLOG_POSTS_ADMIN_QUERY);
      setPosts(data.blogPostsAdmin);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Error al cargar los artículos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (initialPostId === "new") {
      setEditingId("new");
      setForm(EMPTY_FORM);
      setSlugTouched(false);
      setFormError(null);
      return;
    }
    if (typeof initialPostId === "number") {
      const found = posts.find((p) => p.id === initialPostId);
      if (found) {
        setEditingId(found.id);
        setForm(postToForm(found));
        setSlugTouched(true);
        setFormError(null);
      }
      return;
    }
    setEditingId(null);
  }, [initialPostId, posts]);

  const openNewForm = () => {
    setEditingId("new");
    setForm(EMPTY_FORM);
    setSlugTouched(false);
    setFormError(null);
    setFeedback(null);
    onNavigatePost?.("new");
  };

  const openEditForm = (post: BlogPost) => {
    setEditingId(post.id);
    setForm(postToForm(post));
    setSlugTouched(true);
    setFormError(null);
    setFeedback(null);
    onNavigatePost?.(post.id);
  };

  const closeForm = () => {
    setEditingId(null);
    setFormError(null);
    onNavigatePost?.(null);
  };

  const handleTitleChange = (title: string) => {
    setForm((prev) => ({
      ...prev,
      title,
      slug: editingId === "new" && !slugTouched ? slugify(title) : prev.slug,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFeedback(null);

    const trimmedTitle = form.title.trim();
    const trimmedSlug = form.slug.trim();

    if (!trimmedTitle) {
      setFormError("El título es obligatorio.");
      return;
    }
    if (!SLUG_REGEX.test(trimmedSlug)) {
      setFormError(
        "El slug debe contener solo letras minúsculas, números y guiones (ej. mi-primer-articulo)."
      );
      return;
    }

    const tags = parseTags(form.tagsText);
    setSaving(true);
    try {
      if (editingId === "new") {
        const input: BlogPostCreateInput = {
          title: trimmedTitle,
          slug: trimmedSlug,
          excerpt: form.excerpt.trim(),
          contentHtml: form.contentHtml,
          dateLabel: form.dateLabel.trim(),
          tags,
          published: form.published,
        };
        await graphqlRequest<CreateBlogPostMutation, CreateBlogPostMutationVariables>(
          CREATE_BLOG_POST_MUTATION,
          { input }
        );
        setFeedback("Artículo creado correctamente.");
      } else if (typeof editingId === "number") {
        const input: BlogPostUpdateInput = {
          title: trimmedTitle,
          slug: trimmedSlug,
          excerpt: form.excerpt.trim(),
          contentHtml: form.contentHtml,
          dateLabel: form.dateLabel.trim(),
          tags,
          published: form.published,
        };
        await graphqlRequest<UpdateBlogPostMutation, UpdateBlogPostMutationVariables>(
          UPDATE_BLOG_POST_MUTATION,
          { id: editingId, input }
        );
        setFeedback("Artículo actualizado correctamente.");
      }
      await loadPosts();
      closeForm();
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : "Error al guardar el artículo."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (post: BlogPost) => {
    setTogglingId(post.id);
    setError(null);
    setFeedback(null);
    try {
      await graphqlRequest<PublishBlogPostMutation, PublishBlogPostMutationVariables>(
        PUBLISH_BLOG_POST_MUTATION,
        { id: post.id, published: !post.published }
      );
      setFeedback(
        !post.published
          ? `Artículo "${post.title}" publicado.`
          : `Artículo "${post.title}" pasado a borrador.`
      );
      await loadPosts();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Error al cambiar el estado de publicación."
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setFeedback(null);
    try {
      await graphqlRequest<DeleteBlogPostMutation, DeleteBlogPostMutationVariables>(
        DELETE_BLOG_POST_MUTATION,
        { id: deleteTarget.id }
      );
      setFeedback(`Artículo "${deleteTarget.title}" eliminado.`);
      setDeleteTarget(null);
      await loadPosts();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Error al eliminar el artículo."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="panel-section">
      <header className="section-header">
        <div>
          <h2 className="section-title">DevBlog · Artículos</h2>
          <p className="section-subtitle">
            Administra los artículos, borradores y publicaciones del DevBlog.
          </p>
        </div>
        {editingId === null && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={openNewForm}
          >
            Nuevo artículo
          </button>
        )}
      </header>

      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}
      {feedback && (
        <div className="alert alert--success" role="status">
          {feedback}
        </div>
      )}

      {editingId !== null ? (
        <form className="card blog-form" onSubmit={(e) => void handleSubmit(e)}>
          <div className="section-header">
            <h3 className="section-title">
              {editingId === "new" ? "Nuevo artículo" : "Editar artículo"}
            </h3>
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={closeForm}
              disabled={saving}
            >
              Volver al listado
            </button>
          </div>

          {formError && (
            <div className="alert alert--error" role="alert">
              {formError}
            </div>
          )}

          <div className="field-row">
            <div className="field-group">
              <label className="field-label" htmlFor="blog-title">
                Título *
              </label>
              <input
                id="blog-title"
                type="text"
                className="field-input"
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="blog-slug">
                Slug *
              </label>
              <input
                id="blog-slug"
                type="text"
                className="field-input"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setForm((prev) => ({ ...prev, slug: e.target.value }));
                }}
                placeholder="mi-primer-articulo"
                required
              />
            </div>
          </div>

          <div className="field-row">
            <div className="field-group">
              <label className="field-label" htmlFor="blog-date-label">
                Etiqueta de fecha
              </label>
              <input
                id="blog-date-label"
                type="text"
                className="field-input"
                value={form.dateLabel}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dateLabel: e.target.value }))
                }
                placeholder="Dic 2026"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="blog-tags">
                Tags (separados por comas)
              </label>
              <input
                id="blog-tags"
                type="text"
                className="field-input"
                value={form.tagsText}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, tagsText: e.target.value }))
                }
                placeholder="rust, graphql, react"
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="blog-excerpt">
              Extracto
            </label>
            <textarea
              id="blog-excerpt"
              className="field-textarea"
              rows={3}
              value={form.excerpt}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, excerpt: e.target.value }))
              }
            />
          </div>

          <RichTextEditor
            id="blog-content"
            label="Contenido"
            value={form.contentHtml}
            onChange={(html) =>
              setForm((prev) => ({ ...prev, contentHtml: html }))
            }
            minHeight={360}
          />

          <div className="checkbox-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, published: e.target.checked }))
                }
              />
              <span>Publicado</span>
            </label>
          </div>

          <div className="blog-form__actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={closeForm}
              disabled={saving}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={saving}
            >
              {saving ? "Guardando…" : "Guardar artículo"}
            </button>
          </div>
        </form>
      ) : loading ? (
        <div className="card" role="status">
          Cargando artículos…
        </div>
      ) : posts.length === 0 ? (
        <div className="card">
          <p>No hay artículos todavía. Crea el primero con "Nuevo artículo".</p>
        </div>
      ) : (
        <div className="blog-list">
          {posts.map((post) => (
            <article key={post.id} className="card blog-row">
              <div className="blog-row__main">
                <div className="blog-row__title-line">
                  <h3 className="blog-row__title">{post.title}</h3>
                  <span
                    className={`blog-status ${
                      post.published
                        ? "blog-status--published"
                        : "blog-status--draft"
                    }`}
                  >
                    {post.published ? "Publicado" : "Borrador"}
                  </span>
                </div>
                <div className="blog-row__meta">
                  <span className="blog-row__slug">/{post.slug}</span>
                  {post.dateLabel && <span>· {post.dateLabel}</span>}
                </div>
                {post.excerpt && (
                  <p className="blog-row__excerpt">{post.excerpt}</p>
                )}
                {post.tags.length > 0 && (
                  <div className="blog-row__tags">
                    {post.tags.map((tag) => (
                      <span key={tag} className="blog-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="blog-row__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--small"
                  onClick={() => openEditForm(post)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  disabled={togglingId === post.id}
                  onClick={() => void handleTogglePublish(post)}
                >
                  {togglingId === post.id
                    ? "Actualizando…"
                    : post.published
                      ? "Despublicar"
                      : "Publicar"}
                </button>
                <button
                  type="button"
                  className="btn btn--danger btn--small"
                  onClick={() => setDeleteTarget(post)}
                >
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Eliminar artículo"
        message={
          deleteTarget
            ? `¿Seguro que deseas eliminar permanentemente el artículo "${deleteTarget.title}" (${deleteTarget.slug})? Esta acción no se puede deshacer.`
            : ""
        }
        confirmLabel="Sí, eliminar artículo"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
};
