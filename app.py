import urllib.request
import xml.etree.ElementTree as ET
import re
from flask import Flask, jsonify, render_template, request
import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for release notes
cache = {
    "data": None,
    "last_fetched": None
}

CACHE_EXPIRY_SECONDS = 300 # 5 minutes

def parse_xml_feed(xml_data):
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    entries = root.findall('.//atom:entry', ns)
    
    release_notes = []
    
    for entry in entries:
        title_el = entry.find('atom:title', ns)
        date_str = title_el.text if title_el is not None else ""
        
        updated_el = entry.find('atom:updated', ns)
        iso_date = updated_el.text if updated_el is not None else ""
        
        # Try to format the ISO date nicely (e.g., "2026-06-17")
        formatted_date = ""
        if iso_date:
            try:
                formatted_date = iso_date.split('T')[0]
            except Exception:
                formatted_date = date_str
        else:
            formatted_date = date_str
            
        link_el = entry.find('atom:link', ns)
        link = link_el.attrib.get('href', '') if link_el is not None else ''
        
        id_el = entry.find('atom:id', ns)
        entry_id = id_el.text if id_el is not None else ''
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        # Parse the HTML content to split by <h3> (the change types)
        # Each entry can contain multiple change types.
        if content_html:
            # We want to find all occurrences of <h3>Type</h3> followed by content
            # Let's split by <h3>(.*?)</h3>
            parts = re.split(r'<h3>(.*?)</h3>', content_html)
            
            # If the content doesn't start with <h3>, treat the whole thing as General/Unknown type
            if not content_html.strip().startswith('<h3>') and parts[0].strip():
                release_notes.append({
                    "id": f"{entry_id}_0",
                    "date": date_str,
                    "iso_date": formatted_date,
                    "type": "General",
                    "content": parts[0].strip(),
                    "link": link
                })
            
            item_index = 0
            for i in range(1, len(parts), 2):
                if i + 1 < len(parts):
                    change_type = parts[i].strip()
                    change_content = parts[i+1].strip()
                    if change_content:
                        release_notes.append({
                            "id": f"{entry_id}_{item_index}",
                            "date": date_str,
                            "iso_date": formatted_date,
                            "type": change_type,
                            "content": change_content,
                            "link": link
                        })
                        item_index += 1
        else:
            release_notes.append({
                "id": f"{entry_id}_0",
                "date": date_str,
                "iso_date": formatted_date,
                "type": "General",
                "content": "<p>No details available.</p>",
                "link": link
            })
            
    return release_notes

def get_release_notes(force_refresh=False):
    global cache
    now = datetime.datetime.now()
    
    if (not force_refresh and 
        cache["data"] is not None and 
        cache["last_fetched"] is not None and 
        (now - cache["last_fetched"]).total_seconds() < CACHE_EXPIRY_SECONDS):
        return cache["data"], "cache"
        
    try:
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            xml_data = response.read()
        
        notes = parse_xml_feed(xml_data)
        cache["data"] = notes
        cache["last_fetched"] = now
        return notes, "fresh"
    except Exception as e:
        # Fallback to cache on network failure
        if cache["data"] is not None:
            return cache["data"], f"fallback_cache_error_{str(e)}"
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        notes, source = get_release_notes(force_refresh)
        return jsonify({
            "success": True,
            "source": source,
            "last_fetched": cache["last_fetched"].isoformat() if cache["last_fetched"] else None,
            "data": notes
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
