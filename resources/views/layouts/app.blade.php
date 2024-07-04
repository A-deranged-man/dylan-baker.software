<!doctype html>
<html @php(language_attributes())>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        @php(do_action('get_header'))
        @php(wp_head())
        @include('utils.styles')
        @livewireStyles
    </head>

    <body @php(body_class())>
        @php(wp_body_open())
        <div id="app">
            <a class="visually-hidden focus:visible" href="#main">
                {{ __('Skip to content') }}
            </a>

            @include('sections.header')

            <main id="main" class="container mx-auto">
                <div class="{{ $containerInnerClasses }}">
                    @yield('content')
                </div>
            </main>

            @include('sections.footer')
        </div>

        @php(do_action('get_footer'))
        @php(wp_footer())
        @include('utils.scripts')
        @livewireScripts
    </body>
</html>
