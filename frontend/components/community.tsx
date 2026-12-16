"use client";
import { SearchSelect } from "./search-select";
import { useEffect, useState } from "react";
import { Any, api, Button, Card, Empty, Field, Icon } from "./ui";

export default function Community({
  workouts,
  name,
}: {
  workouts: Any[];
  name: string;
}) {
  const completed = workouts
    .filter((w) => w.finished)
    .slice()
    .reverse();
  const [posts, setPosts] = useState<Any[]>([]);
  const [workout, setWorkout] = useState<string>(completed[0]?.id || "");
  const [caption, setCaption] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [remove, setRemove] = useState<string | null>(null);
  useEffect(() => {
    setWorkout((current) =>
      completed.some((w) => w.id === current)
        ? current
        : completed[0]?.id || "",
    );
  }, [workouts]);
  const selected = completed.find((w) => w.id === workout);
  async function load(append = false) {
    const data = await api(`/social/feed?offset=${append ? posts.length : 0}`);
    setPosts((previous) =>
      append
        ? [
            ...previous,
            ...data.posts.filter(
              (p: Any) => !previous.some((x) => x.id === p.id),
            ),
          ]
        : data.posts,
    );
    setMore(data.has_more);
  }
  useEffect(() => {
    let active = true;
    api("/social/feed")
      .then((data) => {
        if (active) {
          setPosts(data.posts);
          setMore(data.has_more);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function act(fn: () => Promise<void>) {
    if (busy || loading) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="community-content">
      <Card className="community-composer">
        <h2>Share a completed workout</h2>
        <p className="muted small-text">
          Visible to signed-in members of this FlexAI instance. Your workouts
          stay private until you share them.
        </p>
        {completed.length ? (
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              void act(async () => {
                await api("/social/posts", "POST", {
                  workout_id: workout,
                  caption,
                });
                setCaption("");
                await load();
                setMessage("Workout shared with the community.");
              });
            }}
          >
            <Field label="Completed workout">
              <SearchSelect
                value={workout}
                disabled={busy || loading}
                onChange={(ev) => setWorkout(ev.target.value)}
              >
                {completed.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name || w.template} ·{" "}
                    {new Date(w.finished).toLocaleDateString()}
                  </option>
                ))}
              </SearchSelect>
            </Field>
            <Field label="Caption (optional)">
              <textarea
                value={caption}
                maxLength={280}
                rows={2}
                placeholder="How did your session go?"
                disabled={busy}
                onChange={(ev) => setCaption(ev.target.value)}
              />
            </Field>
            <div className="community-share-details">
              <p className="muted small-text">
                Shares your profile name ({name}), workout name, date, exercise
                names, working-set count and total reps, plus your caption.
                Private notes, weights and footage are excluded.
              </p>
              <Button type="submit" disabled={busy || loading || !selected}>
                {busy ? "Working…" : "Share workout"}
              </Button>
            </div>
          </form>
        ) : (
          <Empty
            title="Your first post starts with a workout"
            text="Finish a session in the workout tracker, then come back to share it."
          />
        )}
      </Card>
      {error && (
        <div className="alert" role="alert">
          {error}{" "}
          <button
            className="text-button"
            disabled={busy || loading}
            onClick={() => void act(() => load())}
          >
            Retry feed
          </button>
        </div>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <section
        className="community-feed"
        aria-label="Workout feed"
        aria-busy={loading || busy}
      >
        <div className="section-title">
          <h2>Latest workouts</h2>
          <Button
            secondary
            disabled={busy || loading}
            onClick={() => void act(() => load())}
          >
            Refresh
          </Button>
        </div>
        {loading ? (
          <p className="muted" role="status">
            Loading workouts…
          </p>
        ) : !posts.length && !error ? (
          <Empty
            title="The feed starts here"
            text="No workouts have been shared yet. Share a completed session to get things going."
          />
        ) : (
          posts.map((post) => (
            <article key={post.id} className="community-post">
              <header>
                <span className="avatar small" aria-hidden="true">
                  {post.author_name.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <strong>{post.author_name}</strong>
                  <time dateTime={post.created}>
                    {new Date(post.created).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </div>
              </header>
              <h3>{post.workout_name}</h3>
              <p className="community-workout-stats">
                {post.sets} working {post.sets === 1 ? "set" : "sets"}
                <span aria-hidden="true">·</span>
                {post.reps} total reps<span aria-hidden="true">·</span>
                {post.exercises.length}{" "}
                {post.exercises.length === 1 ? "exercise" : "exercises"}
              </p>
              <p className="muted small-text">
                Trained {new Date(post.finished).toLocaleDateString()}
              </p>
              {post.caption && (
                <p className="community-caption">{post.caption}</p>
              )}
              {post.exercises.length > 0 && (
                <details>
                  <summary>View exercises</summary>
                  <ul>
                    {post.exercises.map((exercise: string) => (
                      <li key={exercise}>{exercise}</li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="community-post-actions">
                <button
                  className="community-like"
                  type="button"
                  aria-pressed={post.liked}
                  aria-label={`${post.liked ? "Unlike" : "Like"} ${post.author_name}'s workout`}
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      const result = await api(
                        `/social/posts/${post.id}/like`,
                        post.liked ? "DELETE" : "PUT",
                      );
                      setPosts((previous) =>
                        previous.map((p) =>
                          p.id === post.id ? { ...p, ...result } : p,
                        ),
                      );
                    })
                  }
                >
                  <Icon name="heart" size={18} />
                  <span>
                    {post.likes} {post.likes === 1 ? "like" : "likes"}
                  </span>
                </button>
                {post.mine &&
                  (remove === post.id ? (
                    <div className="community-remove">
                      <span>Remove from feed?</span>
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() =>
                          void act(async () => {
                            await api(`/social/posts/${post.id}`, "DELETE");
                            setPosts((previous) =>
                              previous.filter((p) => p.id !== post.id),
                            );
                            setRemove(null);
                            setMessage(
                              "Post removed. Your workout is still saved.",
                            );
                          })
                        }
                      >
                        Remove
                      </button>
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() => setRemove(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() => setRemove(post.id)}
                    >
                      Remove post
                    </button>
                  ))}
              </div>
            </article>
          ))
        )}
        {more && (
          <Button
            secondary
            disabled={busy}
            onClick={() => void act(() => load(true))}
          >
            Load more
          </Button>
        )}
      </section>
    </div>
  );
}
