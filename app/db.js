export const db = {
    async find(q, callback) {
        if (!q || q.length < 2) {
            callback([])
            return
        }

        try {
            const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`)
            const data = await response.json()

            if (data.results && data.results.length > 0) {
                const results = data.results.map(city => ({
                    name: city.name,
                    code: city.country_code,
                    timezone: city.timezone,
                    full: `${city.name}, ${city.country_code || city.country}`
                }))
                callback(results)
            } else {
                callback([])
            }
        } catch (error) {
            console.error('Geocoding error:', error)
            callback([])
        }
    }
}

export default db
