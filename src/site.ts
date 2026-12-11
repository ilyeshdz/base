import "./style.css";

type Release = {
	tag_name: string;
	name: string;
	html_url: string;
	published_at: string;
	body: string;
};

const target = document.querySelector<HTMLDivElement>("#releases");

function renderReleases(releases: Release[]) {
	if (!target) return;
	target.replaceChildren();

	if (releases.length === 0) {
		target.innerHTML = '<p class="muted">No releases yet. Follow the project on GitHub for updates.</p>';
		return;
	}

	for (const release of releases.slice(0, 5)) {
		const entry = document.createElement("article");
		entry.className = "release";
		const date = new Date(release.published_at).toLocaleDateString("en", {
			day: "numeric",
			month: "short",
			year: "numeric",
		});
		const title = release.name || release.tag_name;
		const content = document.createElement("div");
		const dateLabel = document.createElement("p");
		dateLabel.className = "release-date";
		dateLabel.textContent = date;
		const heading = document.createElement("h3");
		const link = document.createElement("a");
		link.href = release.html_url;
		link.textContent = `${title} ↗`;
		heading.append(link);
		content.append(dateLabel, heading);

		const notes = (release.body || "")
			.split("\n")
			.map((line) => line.trim())
			.filter((line) => /^[-*]\s+/.test(line))
			.slice(0, 4);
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

fetch("/base/releases.json")
	.then((response) => {
		if (!response.ok) throw new Error("Release data unavailable");
		return response.json() as Promise<Release[]>;
	})
	.then(renderReleases)
	.catch(() => {
		if (target) target.innerHTML = '<p class="muted">See the latest updates on <a href="https://github.com/ilyeshdz/base/releases">GitHub</a>.</p>';
	});
