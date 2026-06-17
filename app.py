import os
import ssl
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

# Feed URL
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for parsed releases
cache = {
    "data": None,
    "last_fetched": None
}

def parse_xml_feed():
    """Fetches the Atom feed and parses it into structured release note items."""
    try:
        # Create unverified SSL context for macOS python installations that lack certificates
        context = ssl._create_unverified_context()
        
        # Add User-Agent header to emulate browser request
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'}
        )
        
        with urllib.request.urlopen(req, context=context, timeout=15) as response:
            xml_data = response.read()
            
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        updates = []
        
        # Parse XML
        for entry in root.findall('atom:entry', ns):
            date_str = entry.find('atom:title', ns).text
            updated_str = entry.find('atom:updated', ns).text
            
            link_elem = entry.find('atom:link', ns)
            link = link_elem.attrib.get('href') if link_elem is not None else ""
            if not link:
                # Fallback to standard release notes link
                link = "https://docs.cloud.google.com/bigquery/docs/release-notes"
                
            content_elem = entry.find('atom:content', ns)
            if content_elem is None or not content_elem.text:
                continue
                
            # Parse the HTML content to break down updates by category (using h3 elements)
            soup = BeautifulSoup(content_elem.text, 'html.parser')
            
            current_category = "General"
            current_elements = []
            item_index = 0
            
            for child in soup.contents:
                if child.name == 'h3':
                    # If we already collected elements, save the previous section first
                    if current_elements:
                        updates.append(assemble_item(date_str, updated_str, link, current_category, current_elements, item_index))
                        item_index += 1
                    current_category = child.get_text().strip()
                    current_elements = []
                elif child.name is not None:
                    current_elements.append(child)
            
            # Save the final block of the entry
            if current_elements or current_category != "General":
                updates.append(assemble_item(date_str, updated_str, link, current_category, current_elements, item_index))
                
        return updates, None
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        print(f"Error parsing feed: {error_details}")
        return [], str(e)

def assemble_item(date_str, updated_str, base_link, category, elements, index):
    """Assembles a single release note sub-update object."""
    # Build HTML content
    html_content = "".join(str(el) for el in elements).strip()
    
    # Process relative links to absolute Google Cloud links if needed
    soup = BeautifulSoup(html_content, 'html.parser')
    for a_tag in soup.find_all('a', href=True):
        href = a_tag['href']
        if href.startswith('/'):
            a_tag['href'] = "https://docs.cloud.google.com" + href
            
    processed_html = str(soup)
    
    # Extract clean text for sharing/tweeting
    plain_text = soup.get_text().strip()
    
    # Pre-generate Tweet Text: Short enough, includes link
    # Max length of X/Twitter post: 280 characters.
    # Keep prefix and link: e.g. "BigQuery Release (June 16, 2026) - Feature:\n... Read more: [link]"
    tweet_header = f"🚀 BigQuery {category} ({date_str}):\n"
    tweet_footer = f"\nRead more: {base_link}"
    
    available_len = 280 - len(tweet_header) - len(tweet_footer) - 5
    if len(plain_text) > available_len:
        truncated_text = plain_text[:available_len].rstrip() + "..."
    else:
        truncated_text = plain_text
        
    tweet_text = f"{tweet_header}{truncated_text}{tweet_footer}"
    
    # Try parsing date to standard ISO format for sorting
    iso_date = updated_str
    try:
        dt = datetime.fromisoformat(updated_str)
        iso_date = dt.strftime('%Y-%m-%d')
    except Exception:
        pass
        
    return {
        "id": f"{iso_date}-{index}-{category.lower().replace(' ', '-')}",
        "date": date_str,
        "iso_date": iso_date,
        "category": category,
        "html": processed_html,
        "plain_text": plain_text,
        "tweet_text": tweet_text,
        "link": base_link
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    # Check cache (cache for 10 minutes)
    now = datetime.now()
    if not force_refresh and cache["data"] is not None and cache["last_fetched"] is not None:
        elapsed = (now - cache["last_fetched"]).total_seconds()
        if elapsed < 600: # 10 minutes
            return jsonify({
                "status": "success",
                "cached": True,
                "last_fetched": cache["last_fetched"].isoformat(),
                "releases": cache["data"]
            })
            
    # Fetch fresh data
    releases, error = parse_xml_feed()
    if error:
        return jsonify({
            "status": "error",
            "message": f"Failed to retrieve release notes: {error}",
            "releases": cache["data"] or []
        }), 500
        
    # Update cache
    cache["data"] = releases
    cache["last_fetched"] = now
    
    return jsonify({
        "status": "success",
        "cached": False,
        "last_fetched": now.isoformat(),
        "releases": releases
    })

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
