export async function onRequest(context) {
  const url = new URL(context.request.url);

  // 1. Permanent redirect for www subdomain to apex domain (canonical)
  if (url.hostname === 'www.frameextract.com') {
    url.hostname = 'frameextract.com';
    return Response.redirect(url.toString(), 301);
  }

  // 2. Ensure HTTPS in production
  if (url.protocol === 'http:' && !url.hostname.includes('localhost') && !url.hostname.includes('127.0.0.1')) {
    url.protocol = 'https:';
    return Response.redirect(url.toString(), 301);
  }

  // 3. Fallthrough to static assets
  return await context.next();
}
