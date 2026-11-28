// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
	devtools: { enabled: true },

	modules: [
		'@nuxt/ui',
		'@nuxt/image',
		'@nuxt/fonts',
		'../src/module',
	],

	css: ['~/assets/css/main.css'],

	// The AI assistant's server endpoint (OpenAI-compatible). Local Ollama here; override with
	// NUXT_CM_OFM_EDITOR_AI_BASE_URL / _MODEL / _API_KEY.
	cmOfmEditor: {
		ai: { baseURL: 'http://localhost:11434/v1', model: 'gemma4:latest' },
	},

	// ipx (@nuxt/image) imports h3 v1 helpers; bundled by Nitro v3 it gets h3 v2.
	nitro: { traceDeps: ['ipx'] },

	compatibilityDate: '2025-09-04',

})
