"""Kleiner MCP-Server zum Testen. Aufruf mit „alt“ (Anmeldung) oder „neu“ (zustandslose Fassung)."""
import json
import os
import sys

neu, bereit = sys.argv[1] == "neu", False
print("kein JSON, soll nicht stören", flush=True)
print("Meldung", file=sys.stderr, flush=True)
W = [{"name": "echo", "description": "Gibt Text zurück", "annotations": {"readOnlyHint": True}, "inputSchema": {"$schema": "x", "type": "object", "properties": {"text": {"type": "string"}}, "required": ["text"]}},
     {"name": "umgebung", "inputSchema": {"type": "object"}}, {"name": "fehler", "inputSchema": {"type": "object"}}, {"name": "stirb"}]
for zeile in sys.stdin.buffer:
    n = json.loads(zeile)
    if "method" not in n:        # Antwort auf unser Lebenszeichen
        assert n["result"] == {}
        continue
    if "id" not in n:
        bereit = True
        continue
    m, p, e, f = n["method"], n.get("params") or {}, None, None
    if m == "initialize":
        if neu:
            f = {"code": -32601, "message": "Method not found"}
        else:
            print(json.dumps({"jsonrpc": "2.0", "id": 99, "method": "ping"}), flush=True)
            e = {"protocolVersion": p["protocolVersion"], "capabilities": {"tools": {}}, "serverInfo": {"name": "t", "version": "1"}}
    elif neu and "io.modelcontextprotocol/protocolVersion" not in p.get("_meta", {}) or not neu and not bereit:
        f = {"code": -32600, "message": "nicht bereit"}
    elif m == "tools/list":
        e = {"tools": W[2:]} if p.get("cursor") else {"tools": W[:2], "nextCursor": "2"}
    elif p["name"] == "stirb":
        sys.exit(1)
    elif p["name"] == "fehler":
        e = {"isError": True, "content": [{"type": "text", "text": "Kaputt"}]}
    else:
        e = {"content": [{"type": "text", "text": p["arguments"]["text"] if p["name"] == "echo" else os.environ.get("GEHEIM", "")}]}
    sys.stdout.buffer.write(json.dumps({"jsonrpc": "2.0", "id": n["id"], **({"error": f} if f else {"result": e})}, ensure_ascii=False).encode() + b"\n")
    sys.stdout.flush()
