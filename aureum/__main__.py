"""CLI launcher for the Aureum application server."""

from __future__ import annotations

import os
import uvicorn


def main() -> None:
    host = os.environ.get("AUREUM_HOST", "127.0.0.1")
    port = int(os.environ.get("AUREUM_PORT", "8000"))
    uvicorn.run("aureum.main:app", host=host, port=port, reload=False)


if __name__ == "__main__":
    main()
