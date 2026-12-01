# Sphinx configuration for the retro tiDE docs (Read the Docs theme).
# Build: sphinx-build -W --keep-going -b html docs docs/_build/html
project = "tiDE (retro)"
author = "tiDE contributors"
copyright = "tiDE contributors, MIT"
release = "retro"
extensions = []
templates_path = []
# The CodePlex archive is data, not docs.
exclude_patterns = ["_build", "codeplex-archive", "Thumbs.db", ".DS_Store"]
language = "en"

html_theme = "sphinx_rtd_theme"
html_title = "tiDE retro"
html_static_path = ["_static"]
html_css_files = ["retro.css"]
html_theme_options = {
    "collapse_navigation": False,
    "navigation_depth": 3,
    "sticky_navigation": True,
    "prev_next_buttons_location": "bottom",
}
html_context = {
    "display_github": True,
    "github_user": "XSamuraiCoder",
    "github_repo": "TIde",
    "github_version": "retro",
    "conf_py_path": "/docs/",
}
