/// <reference types="vite/client" />
import "./style.css";

type Release = {
	tag_name: string;
	name: string;
	html_url?: string;
	published_at: string;
	body: string;
};

const target = document.querySelector<HTMLDivElement>("#release-list");
const preview = new URLSearchParams(location.search).has("preview");
const previewReleases: Release[] = [
	{
		tag_name: "v0.2.0",
		name: "v0.2.0",
		published_at: "2026-12-10T12:00:00Z",
		body: "- Added member welcome and goodbye messages.\n- Added private support tickets.",
	},
	{
		tag_name: "v0.1.0",
		name: "v0.1.0",
		published_at: "2026-12-01T12:00:00Z",
		body: "- Added moderation and automod tools.\n- Added per-server settings.",
	},
];

function renderReleases(releases: Release[]) {
	if (!target) return;
	target.replaceChildren();

	if (releases.length === 0) {
		const empty = document.createElement("p");
		empty.className = "muted";
		empty.textContent = "No releases yet.";
		target.append(empty);
		return;
	}

	for (const release of releases.slice(0, 5)) {
		const entry = document.createElement("article");
		entry.className = "release";
		const content = document.createElement("div");
		const date = document.createElement("p");
		date.className = "release-date";
		date.textContent = new Date(release.published_at).toLocaleDateString("en", {
			day: "numeric",
			month: "short",
			year: "numeric",
		});
		const heading = document.createElement("h3");
		const title = release.name || release.tag_name;
		if (release.html_url) {
			const link = document.createElement("a");
			link.href = release.html_url;
			link.textContent = title;
			heading.append(link);
		} else {
			heading.textContent = title;
		}
		content.append(date, heading);

		const notes = (release.body || "")
			.split("\n")
			.map((line) => line.trim())
			.filter((line) => /^[-*]\s+/.test(line))
			.slice(0, 3);
		if (notes.length) {
			const list = document.createElement("ul");
			list.className = "release-notes";
			for (const note of notes) {
				const item = document.createElement("li");
				item.textContent = note.replace(/^[-*]\s+/, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`/g, "");
				list.append(item);
			}
			content.append(list);
		}

		const version = document.createElement("span");
		version.className = "version";
		version.textContent = release.tag_name;
		entry.append(content, version);
		target.append(entry);
	}
}

const releaseData = import.meta.env.DEV && preview ? Promise.resolve(previewReleases) : fetch("/base/releases.json")
	.then((response) => {
		if (Array.isArray(response)) return response;
		if (!response.ok) throw new Error("Release data unavailable");
		return response.json() as Promise<Release[]>;
	})
	.then(renderReleases)
	.catch(() => {
		if (!target) return;
		target.textContent = "";
		const fallback = document.createElement("p");
		fallback.className = "muted";
		fallback.textContent = "Releases are on GitHub.";
		target.append(fallback);
	});
