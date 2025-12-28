// LocalStorage settings wrapper
const settings = {
    get: (key) => JSON.parse(localStorage.getItem(key)),
    set: (key, value) => localStorage.setItem(key, JSON.stringify(value)),
    has: (key) => localStorage.getItem(key) !== null
}

export const clockLogic = {
    init() {
        if (!settings.has('clocks')) {
            this.resetClocks()
        }
        if (!settings.has('twentyfourhour')) {
            settings.set('twentyfourhour', 'on')
        }

        if (!settings.has('collapse')) {
            settings.set('collapse', 'off')
        }

    },

    isTwentyFourHour() {
        return settings.get('twentyfourhour')
    },



    isCollapsed() {
        return settings.get('collapse')
    },



    getClocks() {
        return settings.get('clocks') || []
    },

    setClocks(clocks) {
        settings.set('clocks', clocks)
    },

    resetClocks() {
        settings.set('clocks', [
            { name: 'Berlin', full: 'Berlin, DE', timezone: 'Europe/Berlin', tray: 1 },
            { name: 'New York', full: 'New York, US', timezone: 'America/New_York', tray: 1 },
        ])
    },

    getTzTime(tz, offset) {
        let tzDate = new Date().toLocaleString('en-US', { timeZone: tz })
        let utc_offset = new Date(tzDate).getTime() + (offset ? offset : 0)
        return this.formatTime(utc_offset)
    },

    formatTime(ts, local) {
        let date = new Date(ts)
        let hours = local ? date.getUTCHours() : date.getHours()
        let minutes = local ? date.getUTCMinutes() : date.getMinutes()
        let ampm = hours >= 12 ? 'PM' : 'AM'
        let morning = hours >= 4 && hours < 21 ? 'morning' : 'evening'

        minutes = minutes < 10 ? '0' + minutes : minutes

        if (this.isTwentyFourHour() === 'off') {
            hours = hours % 12
            hours = hours ? hours : 12

            return {
                time: `${hours}:${minutes} ${ampm}`,
                morning: morning
            }
        } else {
            if (hours < 10) hours = '0' + hours

            return {
                time: `${hours}:${minutes}`,
                morning: morning
            }
        }
    },


}

export default clockLogic
