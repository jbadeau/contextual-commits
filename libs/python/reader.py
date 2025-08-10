# Minimal Python reader
import re, json, hashlib

def parse_commit_message(msg: str):
    begin = msg.find("-----BEGIN CONTEXTUAL COMMIT")
    end = msg.find("-----END CONTEXTUAL COMMIT-----")
    if begin == -1 or end == -1:
        return None
    block_start = msg.find("\n", begin) + 1
    block = msg[block_start:end].strip() + "\n"
    m = re.search(r"Context-Block-Hash:\s*(sha256:[0-9a-f]+)", msg, re.I)
    if m:
        h = "sha256:" + hashlib.sha256(block.encode("utf-8")).hexdigest()
        if h != m.group(1):
            raise ValueError("Context-Block-Hash mismatch")
    return json.loads(block)
