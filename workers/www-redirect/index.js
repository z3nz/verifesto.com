// www.verifesto.com -> verifesto.com, keeping path and query.
export default {
  fetch(request) {
    const url = new URL(request.url)
    url.hostname = 'verifesto.com'
    url.protocol = 'https:'
    url.port = ''
    return Response.redirect(url.toString(), 301)
  },
}
