/* Public settings. The client ID is the one the chemistry lessons use; it is not a secret.
   api is the address of the server in server/. While it is empty, Friends and notifications stay hidden.
   rooms is where Friends and Study together go from 3.0.0 on, on the website and in the Android betas, so they can meet in one room. Same database as api, which older apps still use and which does the Android sign-in.
   appClientId is the client the Android apps sign in with, through signin.html. */
const CONFIG = { clientId: '852281006837-uoiju0d14f6mjd2j7nv29jda7md0htut.apps.googleusercontent.com', api: 'https://mid-focus.jhost.workers.dev', rooms: 'https://mid-focus-beta.jhost.workers.dev', appClientId: '852281006837-m7ndfs8jf879t8svtof2nf0ujrvbasn0.apps.googleusercontent.com' };
