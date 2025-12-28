import Sortable from 'sortablejs'
import db from './db.js'
import clock from './clock.js'

const $ = selector => document.querySelector(selector)
const $all = selector => document.querySelectorAll(selector)

function init() {
    theme()
    slider()
    clocks()
    search()
    startup()
    twentyforhour()
    sortable()
    settingsDropdown()

    console.log('App ready')

    // Initial load of clocks
    const savedClocks = clock.getClocks()
    savedClocks.forEach(c => addClockUI(c))
}

function sortable() {
    Sortable.create($('.clock'), {
        draggable: '.clock-item',
        onUpdate: () => {
            let sortTo = []
            $all('.clock button').forEach(item => {
                let timezone = item.querySelector('time').getAttribute('data-timezone')
                sortTo.push(timezone)
            })

            // Update settings
            const currentClocks = clock.getClocks()
            const sortedClocks = sortTo.map(tz => {
                return currentClocks.find(c => c.timezone === tz)
            }).filter(Boolean)
            clock.setClocks(sortedClocks)
        },
    })
}


function slider() {
    let isLocked = false
    let resetIcon = null
    let isDraggingExternal = false
    let startX = 0
    let startValue = 0
    let hasMoved = false

    current()

    const sliderInput = $('.slider input')
    const labelNow = $('.slider .now')

    // Create reset icon overlay
    createResetIcon()

    // Unified Input Listener
    sliderInput.addEventListener('input', () => {
        if (!isDraggingExternal) {
            sliderRecalc()
            lockSlider()
            updateResetIconPosition()
        }
    })

    // Stylistic interaction classes
    sliderInput.addEventListener('mousedown', () => $('.slider').classList.add('is-interacting'))
    sliderInput.addEventListener('touchstart', () => $('.slider').classList.add('is-interacting'))
    sliderInput.addEventListener('mouseup', () => $('.slider').classList.remove('is-interacting'))
    sliderInput.addEventListener('touchend', () => $('.slider').classList.remove('is-interacting'))

    // Update reset icon position on window resize
    window.addEventListener('resize', () => {
        if (isLocked) {
            updateResetIconPosition()
        }
    })

    // Make label draggable
    labelNow.style.cursor = 'grab'
    labelNow.addEventListener('mousedown', startDrag)
    labelNow.addEventListener('touchstart', startDrag)

    function createResetIcon() {
        resetIcon = document.createElement('div')
        resetIcon.id = 'slider-reset-icon'
        // Pointer events must be auto to capture clicks/drags.
        resetIcon.className = 'absolute opacity-0 transition-opacity duration-300 cursor-pointer z-20 flex items-center justify-center'
        resetIcon.style.width = '24px'
        resetIcon.style.height = '24px'

        resetIcon.innerHTML = `
            <i class="w-full h-full bg-contain bg-no-repeat bg-center icon-reset block drop-shadow-lg scale-75"></i>
        `

        // Use global drag handler for reset icon too
        resetIcon.addEventListener('mousedown', startDrag)
        resetIcon.addEventListener('touchstart', startDrag)

        $('.slider').appendChild(resetIcon)
    }

    function updateResetIconPosition() {
        if (!resetIcon) return

        const track = sliderInput
        const rect = track.getBoundingClientRect()
        const parentRect = $('.slider').getBoundingClientRect()

        const min = parseFloat(track.min)
        const max = parseFloat(track.max)
        const ratio = (track.value - min) / (max - min)

        const thumbWidth = 24
        const thumbCenter = ratio * (rect.width - thumbWidth) + (thumbWidth / 2)

        resetIcon.style.left = `${thumbCenter}px`

        // Vertical center of the track
        const centerY = (rect.top + rect.height / 2) - parentRect.top
        resetIcon.style.top = `${centerY}px`
        resetIcon.style.transform = 'translate(-50%, -50%)'
    }

    let dragOffset = 0 // Offset between click and thumb center

    function startDrag(e) {
        if (e.type === 'mousedown') e.preventDefault()

        isDraggingExternal = true
        hasMoved = false
        $('.slider').classList.add('is-interacting')
        labelNow.style.cursor = 'grabbing'

        const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX
        const sliderRect = sliderInput.getBoundingClientRect()

        // Calculate where the thumb center is currently in pixels relative to track
        const min = parseFloat(sliderInput.min)
        const max = parseFloat(sliderInput.max)
        const ratio = (sliderInput.value - min) / (max - min)
        const thumbWidth = 24
        const currentThumbPixels = ratio * (sliderRect.width - thumbWidth) + (thumbWidth / 2)
        const currentThumbGlobalX = sliderRect.left + currentThumbPixels

        // Store the distance from click to thumb center
        dragOffset = clientX - currentThumbGlobalX

        startX = clientX
        startValue = parseInt(sliderInput.value)

        document.addEventListener('mousemove', onDrag)
        document.addEventListener('touchmove', onDrag, { passive: false })
        document.addEventListener('mouseup', stopDrag)
        document.addEventListener('touchend', stopDrag)
    }

    function onDrag(e) {
        if (!isDraggingExternal) return

        const clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX
        const sliderRect = sliderInput.getBoundingClientRect()

        // Subtract the click offset to find the intended thumb center
        const adjustedX = clientX - dragOffset
        const relativeX = adjustedX - sliderRect.left

        const thumbWidth = 24
        // Calculate ratio based on center of track range
        let percentage = Math.max(0, Math.min(1, (relativeX - thumbWidth / 2) / (sliderRect.width - thumbWidth)))
        let newValue = Math.round(percentage * (sliderInput.max - sliderInput.min) + parseInt(sliderInput.min))

        if (Math.abs(clientX - startX) > 5) {
            hasMoved = true
            if (e.type === 'touchmove') e.preventDefault()
        }

        if (sliderInput.value != newValue) {
            sliderInput.value = newValue
            sliderRecalc()
            lockSlider()
            updateResetIconPosition()
        }
    }

    function stopDrag(e) {
        isDraggingExternal = false
        $('.slider').classList.remove('is-interacting')
        labelNow.style.cursor = 'grab'

        document.removeEventListener('mousemove', onDrag)
        document.removeEventListener('touchmove', onDrag)
        document.removeEventListener('mouseup', stopDrag)
        document.removeEventListener('touchend', stopDrag)

        // Check for click on reset icon
        if (!hasMoved) {
            // If the target or parent was the reset icon
            const target = e.target
            if (resetIcon && (target === resetIcon || resetIcon.contains(target))) {
                e.preventDefault()
                unlockSlider()
                return
            }
        }
    }

    function lockSlider() {
        if (isLocked) return
        isLocked = true
        $('.slider').classList.add('is-locked')
        showResetIcon()
    }

    function unlockSlider() {
        isLocked = false
        $('.slider').classList.remove('is-locked')
        hideResetIcon()
        smoothReturnToCurrent()
    }

    function smoothReturnToCurrent() {
        const startValue = parseFloat(sliderInput.value)
        const targetValue = (new Date().getHours() * 60) + new Date().getMinutes()

        // Don't animate if close enough
        if (Math.abs(startValue - targetValue) < 1) {
            current()
            return
        }

        const startTime = performance.now()
        const duration = 600 // ms

        function animate(currentTime) {
            if (isDraggingExternal || $('.slider').classList.contains('is-interacting') || isLocked) {
                return
            }

            const elapsed = currentTime - startTime
            const progress = Math.min(elapsed / duration, 1)

            // Cubic ease out
            const ease = 1 - Math.pow(1 - progress, 3)

            const currentVal = startValue + (targetValue - startValue) * ease
            sliderInput.value = currentVal
            sliderRecalc()

            if (progress < 1) {
                requestAnimationFrame(animate)
            } else {
                current()
            }
        }
        requestAnimationFrame(animate)
    }

    function showResetIcon() {
        if (resetIcon) {
            resetIcon.style.opacity = '1'
            resetIcon.style.pointerEvents = 'auto'
            updateResetIconPosition()
        }
    }

    function hideResetIcon() {
        if (resetIcon) {
            resetIcon.style.opacity = '0'
            resetIcon.style.pointerEvents = 'none'
        }
    }

    function current() {
        // Only update if not locked
        if (isLocked) return
        $('.slider input').value = (new Date().getHours() * 60) + new Date().getMinutes()
        sliderRecalc()
    }
}

function theme() {
    const themeBtns = $all('.theme-btn')

    const setTheme = (mode, save = true) => {
        let isDark = false
        if (mode === 'system') {
            isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        } else {
            isDark = mode === 'dark'
        }

        document.documentElement.classList.toggle('dark', isDark)
        $('.app').classList.toggle('dark', isDark)

        themeBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.theme === mode)
        })

        if (save) {
            localStorage.setItem('theme-preference', mode)
        }
    }

    // Load saved preference
    const savedTheme = localStorage.getItem('theme-preference') || 'system'
    setTheme(savedTheme, false)

    themeBtns.forEach(btn => {
        btn.addEventListener('click', () => setTheme(btn.dataset.theme))
    })

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (localStorage.getItem('theme-preference') === 'system' || !localStorage.getItem('theme-preference')) {
            setTheme('system', false)
        }
    })
}

function settingsDropdown() {
    const trigger = $('#settings-trigger')
    const dropdown = $('#settings-dropdown')

    if (!trigger || !dropdown) return

    const toggleDropdown = () => {
        dropdown.classList.toggle('hidden')
    }

    const closeDropdown = () => {
        dropdown.classList.add('hidden')
    }

    trigger.addEventListener('click', (e) => {
        e.stopPropagation()
        toggleDropdown()
    })

    // Close dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!dropdown.classList.contains('hidden') &&
            !dropdown.contains(e.target) &&
            !trigger.contains(e.target)) {
            closeDropdown()
        }
    })
}

function twentyforhour() {
    const switchEl = $('#twentyfourhour-switch')

    const updateUI = (is24H) => {
        switchEl.setAttribute('aria-checked', is24H)

        if (is24H) {
            $('.slider .from').innerText = '00:00'
            $('.slider .to').innerText = '23:59'
            $('.clock').classList.remove('ampm')
        }
        else {
            $('.clock').classList.add('ampm')
            $('.slider .from').innerText = '12:00 AM'
            $('.slider .to').innerText = '11:59 PM'
        }
        sliderRecalc()
        updateTime()
    }

    // Initial state
    const is24H = clock.isTwentyFourHour() === 'on'
    updateUI(is24H)

    switchEl.addEventListener('click', () => {
        const val = clock.toggleSetting('twentyfourhour')
        updateUI(val === 'on')
    })
}







function startup() {
    // Disabled for web
    const el = $('.startup')
    if (el) el.style.display = 'none'
}



function search() {
    const container = $('#search-container')
    const trigger = $('#add-city-trigger')

    const input = $('#search-input')
    const resultsList = $('#search-results')
    const closeBtn = $('#close-search')
    const clearBtn = $('#clear-search-text')

    const updateClearBtn = () => {
        if (input.value.trim().length > 0) {
            clearBtn.classList.remove('hidden')
        } else {
            clearBtn.classList.add('hidden')
        }
    }

    const showSearch = () => {
        container.classList.remove('hidden')
        trigger.classList.add('hidden')
        input.focus()
        updateClearBtn()
    }

    const hideSearch = () => {
        container.classList.add('hidden')
        trigger.classList.remove('hidden')
        input.value = ''
        resultsList.innerHTML = ''
        resultsList.classList.add('hidden')
        updateClearBtn()
    }

    $('#btn-add-city').addEventListener('click', showSearch)
    closeBtn.addEventListener('click', hideSearch)

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = ''
            input.focus()
            resultsList.innerHTML = ''
            resultsList.classList.add('hidden')
            updateClearBtn()
        })
    }

    input.addEventListener('input', () => {
        updateClearBtn()
    })

    input.addEventListener('keyup', async e => {
        let keycode = e.keyCode ? e.keyCode : e.which
        let q = input.value.trim()

        if (keycode === 27) { // ESC
            hideSearch()
            return
        }

        if (q === '') {
            resultsList.innerHTML = ''
            resultsList.classList.add('hidden')
            return
        }

        db.find(q, results => {
            if (results && results.length > 0) {
                resultsList.innerHTML = ''
                results.forEach(city => {
                    const item = document.createElement('div')
                    item.className = 'flex items-center justify-between p-3 px-4 m-1 rounded-xl cursor-pointer transition-all hover:bg-black/5 dark:hover:bg-white/10 group'
                    item.innerHTML = `
                        <span class="font-medium text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">${city.name}</span>
                        <span class="text-sm font-medium text-zinc-400 dark:text-zinc-500 group-hover:text-blue-400 dark:group-hover:text-blue-300">${city.code || ''}</span>
                    `
                    item.addEventListener('click', () => {
                        let clocks = clock.getClocks()
                        if (!clocks.find(c => c.timezone === city.timezone)) {
                            const newClock = { name: city.name, full: city.full, timezone: city.timezone, tray: 0 }
                            clocks.push(newClock)
                            clock.setClocks(clocks)
                            addClockUI(newClock)
                        }
                        hideSearch()
                    })
                    resultsList.appendChild(item)
                })
                resultsList.classList.remove('hidden')
            } else {
                resultsList.innerHTML = '<div class="p-6 text-center text-zinc-500 dark:text-zinc-400 text-sm">No cities found</div>'
                resultsList.classList.remove('hidden')
            }
        })
    })

    // Hide search when clicking outside the input area
    container.addEventListener('click', (e) => {
        if (e.target === container) hideSearch()
    })
}

function clocks() {
    setTimeout(function () {
        updateTime()
        runClock()
    }, 1)

    function runClock() {
        let now = new Date()
        let tick = (60 - now.getSeconds()) * 1000 - now.getMilliseconds()

        setTimeout(function () {
            // Only update if not locked and not being interacted with
            const sliderEl = $('.slider')
            const isLocked = sliderEl.classList.contains('is-locked')
            const isInteracting = sliderEl.classList.contains('is-interacting')

            if (!isLocked && !isInteracting) {
                $('.slider input').value = (new Date().getHours() * 60) + new Date().getMinutes()
                sliderRecalc()
            }
            updateTime()
            runClock()
        }, tick)
    }
}

function addClockUI(clockData) {
    if (!clockData.timezone) return

    let button = document.createElement('button')
    button.className = 'clock-item group'
    // Removed logic for tray highlighting

    button.innerHTML = `
        <div class="m-4 flex-grow flex flex-col pointer-events-none">
            <span class='name block text-xl font-semibold outline-none pointer-events-auto' contenteditable='true' spellcheck='false'>${clockData.full}</span>
            <time class='text-sm opacity-60 font-mono tracking-wider transition-all duration-500' data-timezone='${clockData.timezone}'></time>
        </div>
        <div class="flex items-center gap-4 opacity-0 group-hover:opacity-100 transition-all duration-300 transform pr-4">
            <span class='delete w-8 h-8 rounded-full hover:bg-red-500/10 flex items-center justify-center transition-colors cursor-pointer' title="Remove clock">
                <i class='w-5 h-5 bg-contain bg-no-repeat bg-center icon-remove opacity-50 hover:opacity-100'></i>
            </span>
        </div>
    `

    var inputPrevName = ''

    button.querySelector('.name').addEventListener('focus', e => {
        e.stopPropagation()
        let input = e.target.closest('.name')
        input.classList.add('ring-2', 'ring-hovrly-accent/30', 'bg-white/5', 'rounded-lg', 'px-2', '-mx-2')
        input.scrollLeft = 0
        inputPrevName = input.innerText
    })

    button.querySelector('.name').addEventListener('blur', e => {
        e.stopPropagation()
        let input = e.target.closest('.name')
        input.classList.remove('ring-2', 'ring-hovrly-accent/30', 'bg-white/5', 'rounded-lg', 'px-2', '-mx-2')

        // Save changes on blur
        const newName = input.innerText.trim()
        if (newName && newName !== inputPrevName) {
            let clocks = clock.getClocks()
            const timezone = button.querySelector('time').getAttribute('data-timezone')
            const idx = clocks.findIndex(c => c.timezone === timezone)

            if (idx !== -1) {
                clocks[idx].name = newName
                clocks[idx].full = newName
                clock.setClocks(clocks)
                inputPrevName = newName
            }
        } else {
            input.innerText = inputPrevName
        }
    })

    button.querySelector('.name').addEventListener('paste', e => {
        let ev = (e.originalEvent || e)
        let input = ev.target.closest('.name')
        let text = ev.clipboardData.getData('text/plain')
        inputPrevName = input.innerText
        text = text.replace(/<\/?[^>]+(>|$)/g, '').trim()
        document.execCommand('insertHTML', false, text)
        e.preventDefault()
    })

    button.querySelector('.name').addEventListener('keydown', e => {
        let keycode = e.keyCode ? e.keyCode : e.which
        let input = e.target.closest('.name')

        if (keycode === 13) {
            input.blur()
            e.preventDefault()
        }

        if (keycode === 27) {
            input.innerText = inputPrevName
            input.blur()
            e.preventDefault()
        }
    })

    // Removed eye click listener

    button.querySelector('.delete').addEventListener('click', e => {
        e.stopPropagation()
        let clocks = clock.getClocks()
        const name = button.querySelector('.name').innerText
        const newClocks = clocks.filter(c => c.full !== name)
        clock.setClocks(newClocks)
        button.parentNode.removeChild(button)
        updateAppHeight()
    })

    $('.clock').appendChild(button)
    $('.clock').scrollTop = $('.clock').scrollHeight

    updateTime()
    updateAppHeight()
}

function updateTime() {
    let val = $('.slider input').value
    let now = new Date(), then = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)
    let diff = Math.floor((now.getTime() - then.getTime()) / 1000)
    let offset = (Math.floor((val * 60) - diff)) * 1000

    $all('.clock button').forEach(item => {
        let time = item.querySelector('time')
        let tz = clock.getTzTime(time.getAttribute('data-timezone'), offset)

        time.classList.remove('morning', 'evening')
        time.classList.add(tz.morning)
        time.innerText = tz.time
    })
}

function sliderRecalc() {
    let el = $('.slider input')
    let format = clock.formatTime(el.value * 60 * 1000, true)
    let is24H = clock.isTwentyFourHour() === 'on' ? true : false

    const label = $('.slider .now')
    label.innerText = format.time

    // Smooth opacity transitions for labels
    // $('.slider .from').classList.toggle('opacity-0', el.value < (is24H ? 200 : 250))
    // $('.slider .from').classList.toggle('opacity-30', el.value >= (is24H ? 200 : 250))

    // $('.slider .to').classList.toggle('opacity-0', el.value > (is24H ? 1080 : 950))
    // $('.slider .to').classList.toggle('opacity-30', el.value <= (is24H ? 1080 : 950))

    updateTime()

    // --- Adaptive positioning logic (Adaptive Flip Zone) ---
    // We calculate the flip zone size based on the label width to keep it perfectly stationary.
    const flipCenter = 0.75 // Central point of transition
    const maxRadius = 24
    const yOffset = -52    // Lowered back onto the point for text-xl label

    const thumbWidth = 24
    const ratio = (el.value - el.min) / (el.max - el.min)
    const trackWidth = el.offsetWidth
    const trackRange = trackWidth - thumbWidth
    const centerPos = ratio * trackRange + (thumbWidth / 2)

    // Dynamically calculate the ratio range needed for a stationary flip
    const labelWidth = label.offsetWidth || 96 // fallback if needed
    const halfRange = (labelWidth / trackRange) / 2

    const flipStart = Math.max(0, flipCenter - halfRange)
    const flipEnd = Math.min(1, flipCenter + halfRange)

    let translateX, blRadius, brRadius

    if (ratio < flipStart) {
        // ZONE 1: Left of transition (BL sharp)
        translateX = 0
        blRadius = 0
        brRadius = maxRadius
    } else if (ratio > flipEnd) {
        // ZONE 3: Right of transition (BR sharp)
        translateX = -100
        blRadius = maxRadius
        brRadius = 0
    } else {
        // ZONE 2: TRANSITION (Perfectly Stationary)
        const localT = (ratio - flipStart) / (flipEnd - flipStart)
        translateX = -100 * localT

        blRadius = maxRadius * localT
        brRadius = maxRadius * (1 - localT)
    }

    label.style.left = `${centerPos}px`
    label.style.transform = `translateX(${translateX}%) translateY(${yOffset}px)`

    label.style.borderBottomLeftRadius = `${blRadius}px`
    label.style.borderBottomRightRadius = `${brRadius}px`
    label.style.borderTopLeftRadius = `${maxRadius}px`
    label.style.borderTopRightRadius = `${maxRadius}px`
}

function updateAppHeight() {
    // In browser this might not be needed, but we can set a container height if desired
}

// Fix for ES modules: DOMContentLoaded may have already fired
if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', init)
} else {
    init()
}

document.addEventListener('dragover', event => event.preventDefault())
document.addEventListener('drop', event => event.preventDefault())
