
import { useState } from 'react';
import {
  Plus,
  BriefcaseBusiness,
  Image as ImageIcon,
  Pencil,
  Trash2,
  ExternalLink,
  Star,
} from 'lucide-react';

import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import {
  Badge,
  Card,
  Empty,
  ErrorNote,
  Input,
  Loading,
  Modal,
  PageHeader,
  Textarea,
  useApi,
  useToast,
} from '../../components/ui.jsx';

import ImageUploader from '../../components/storefront/ImageUploader.jsx';

const blankProject = () => ({
  title: '',
  category: '',
  summary: '',
  description: '',
  client: '',
  projectDate: '',
  images: [],
  featured: false,
  published: true,
});

function ProjectEditor({ project, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    ...blankProject(),
    ...(project || {}),
    images: [
      project?.coverImage,
      ...(project?.galleryImages || []),
    ].filter(Boolean),
    projectDate: project?.projectDate
      ? new Date(project.projectDate).toISOString().slice(0, 10)
      : '',
  }));

  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (key) => (event) => {
    setForm((current) => ({
      ...current,
      [key]:
        event.target.type === 'checkbox'
          ? event.target.checked
          : event.target.value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const body = {
        title: form.title,
        category: form.category,
        summary: form.summary,
        description: form.description,
        client: form.client,
        projectDate: form.projectDate || null,
        coverImage: form.images[0] || '',
        galleryImages: form.images.slice(1),
        servicesProvided: project?.servicesProvided || [],
        tags: project?.tags || [],
        externalUrl: project?.externalUrl || '',
        featured: form.featured,
        published: form.published,
      };

      await api(
        project?._id
          ? `/portfolio/${project._id}`
          : '/portfolio',
        {
          method: project?._id ? 'PATCH' : 'POST',
          biz: true,
          body,
        }
      );

      await onSaved();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={project ? 'Edit project' : 'Add portfolio project'}
      wide
    >
      <form onSubmit={submit} className="space-y-5">
        <ErrorNote error={error} />

        <div>
          <p className="mb-2 text-sm font-semibold">Project photos</p>
          <ImageUploader
            label="Project gallery"
            value={form.images}
            onChange={(images) =>
              setForm((current) => ({ ...current, images }))
            }
            maxFiles={10}
            helperText="The first photo becomes the cover image. Upload up to 10 JPG, PNG or WebP images, maximum 5 MB each."
          />
        </div>

        <Input
          id="portfolio-title"
          label="Project title"
          required
          minLength={2}
          maxLength={160}
          value={form.title}
          onChange={update('title')}
          placeholder="e.g. Modern family home renovation"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="portfolio-category"
            label="Category"
            maxLength={100}
            value={form.category}
            onChange={update('category')}
            placeholder="e.g. Interior design"
          />

          <Input
            id="portfolio-client"
            label="Client name (optional)"
            maxLength={160}
            value={form.client}
            onChange={update('client')}
            placeholder="e.g. Private residential client"
          />
        </div>

        <Input
          id="portfolio-date"
          label="Completion date (optional)"
          type="date"
          value={form.projectDate}
          onChange={update('projectDate')}
        />

        <Textarea
          id="portfolio-summary"
          label="Short introduction"
          rows={2}
          value={form.summary}
          onChange={update('summary')}
          placeholder="A short description customers can read while browsing your work."
        />

        <Textarea
          id="portfolio-description"
          label="Project details"
          rows={5}
          value={form.description}
          onChange={update('description')}
          placeholder="Describe the project, what the customer needed and the work you completed."
        />

        <div className="space-y-3 rounded-xl border border-line p-4">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={form.featured}
              onChange={update('featured')}
            />
            <span>
              <span className="block font-semibold">Featured project</span>
              <span className="text-xs text-muted">
                Give this project priority in featured portfolio sections.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4"
              checked={form.published}
              onChange={update('published')}
            />
            <span>
              <span className="block font-semibold">Publish project</span>
              <span className="text-xs text-muted">
                Make this project visible on your public portfolio.
              </span>
            </span>
          </label>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="btn-primary"
            disabled={busy}
          >
            {busy
              ? 'Saving project…'
              : project
                ? 'Save changes'
                : 'Add project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Portfolio() {
  const { can, hasFeature } = useAuth();
  const toast = useToast();

  const [editor, setEditor] = useState(null);

  const { data, loading, error, reload } = useApi(
    () => api('/portfolio?limit=100', { biz: true }),
    []
  );

  const projects = data?.items || [];
  const canWrite = can('services.write');
  const portfolioAccess = hasFeature('services');

  const removeProject = async (project) => {
    if (!window.confirm(`Delete "${project.title}"? This cannot be undone.`)) {
      return;
    }

    try {
      await api(`/portfolio/${project._id}`, {
        method: 'DELETE',
        biz: true,
      });

      await reload();
      toast('Project deleted');
    } catch (failure) {
      toast(failure.message || 'Could not delete project', 'bad');
    }
  };

  const publishedCount = projects.filter(
    (project) => project.published
  ).length;

  const draftCount = projects.length - publishedCount;

  return (
    <>
      <PageHeader
        title="Portfolio"
        sub="Show customers the projects and work your business has completed."
        actions={
          canWrite && portfolioAccess && (
            <button
              className="btn-primary"
              onClick={() => setEditor({})}
            >
              <Plus className="h-4 w-4" />
              Add project
            </button>
          )
        }
      />

      {!portfolioAccess && (
        <Card className="mb-5 p-5">
          <p className="font-semibold">Portfolio access unavailable</p>
          <p className="mt-1 text-sm text-muted">
            Portfolio management requires the Services feature and an active
            subscription.
          </p>
        </Card>
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-muted">Total projects</p>
          <p className="mt-2 text-2xl font-bold">{projects.length}</p>
        </Card>

        <Card className="p-4">
          <p className="text-sm text-muted">Published</p>
          <p className="mt-2 text-2xl font-bold">{publishedCount}</p>
        </Card>

        <Card className="p-4">
          <p className="text-sm text-muted">Drafts</p>
          <p className="mt-2 text-2xl font-bold">{draftCount}</p>
        </Card>
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorNote error={error} retry={reload} />
      ) : projects.length === 0 ? (
        <Card className="p-5">
          <Empty
            icon={BriefcaseBusiness}
            title="Your portfolio starts here"
            hint="Add photos and details of completed projects. Customers will be able to explore your work on your storefront."
            action={
              canWrite && portfolioAccess && (
                <button
                  className="btn-primary"
                  onClick={() => setEditor({})}
                >
                  <Plus className="h-4 w-4" />
                  Add your first project
                </button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Card
              key={project._id}
              className="overflow-hidden"
            >
              <div className="relative aspect-[4/3] bg-paper">
                {project.coverImage ? (
                  <img
                    src={project.coverImage}
                    alt={project.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted">
                    <ImageIcon className="h-10 w-10" />
                  </div>
                )}

                {project.featured && (
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow-sm">
                    <Star className="h-3 w-3 fill-current" />
                    Featured
                  </span>
                )}
              </div>

              <div className="space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={project.published ? 'ok' : 'muted'}>
                    {project.published ? 'Published' : 'Draft'}
                  </Badge>

                  {project.category && (
                    <span className="text-xs text-muted">
                      {project.category}
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="font-semibold">{project.title}</h2>

                  {project.summary && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted">
                      {project.summary}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-line pt-3">
                  <span className="text-xs text-muted">
                    {(project.galleryImages || []).length +
                      (project.coverImage ? 1 : 0)} photos
                  </span>

                  {canWrite && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="btn-ghost !min-h-9 !px-2"
                        onClick={() => setEditor(project)}
                        aria-label={`Edit ${project.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                        Edit
                      </button>

                      <button
                        type="button"
                        className="btn-ghost !min-h-9 !px-2 text-danger"
                        onClick={() => removeProject(project)}
                        aria-label={`Delete ${project.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editor && (
        <ProjectEditor
          project={editor._id ? editor : null}
          onClose={() => setEditor(null)}
          onSaved={async () => {
            setEditor(null);
            await reload();
            toast('Project saved');
          }}
        />
      )}
    </>
  );
}
