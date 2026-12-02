# Architecture

Decision: static-first, portable generated HTML/CSS, with content versioned independently of templates. Prefer a standard-library build and tests initially; no runtime framework or database required for public informational pages. Output must be usable on ordinary static hosting. A future editor, newsletter or registration service is a separate decision based on actual needs, data protection and cost.

Preserve original paths, source dates, media metadata, attribution and language. The build must reject duplicate or unsafe paths, missing references and unescaped content. Store no WordPress database dump, credentials, private comments or subscriber records in Git. No third-party embeds by default. A release needs verified host headers, redirects, error behavior, accessibility and content parity; repository CI is not production acceptance.
