/**
 * Dotes Fiscal - plugin page: tab navigation (with the
 * matching submenu item), sub-tabs, links between tabs, confirmations and the
 * "unsaved changes" hint of the save bar.
 *
 * The only tab controller of the page. Switching fades the current tab out and
 * the new one in, and triggers the jQuery event "dotesFiscal:tabShown"
 * (target selector) so add-on tabs can load their data when first shown.
 */
jQuery( function ( $ ) {
	'use strict';

	var $nav = $( '.dotes-fiscal-page .dotes-tabs-nav' );
	if ( ! $nav.length ) {
		return;
	}

	var reduceMotion = window.matchMedia && window.matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
	var leaveTimer = null;

	function highlightSubmenu( target ) {
		$( '#adminmenu .wp-submenu li' ).removeClass( 'current' );
		$( '#adminmenu .wp-submenu a[href$="dotes-fiscal' + target + '"]' ).parent().addClass( 'current' );
	}

	function show( target ) {
		$( target ).removeClass( 'is-leaving' ).addClass( 'active' ).show();
		$( document ).trigger( 'dotesFiscal:tabShown', [ target ] );
	}

	function activate( target, push ) {
		var $link = $nav.find( 'a[href="' + target + '"]' );
		if ( ! $link.length ) {
			return;
		}
		var $current = $( '.dotes-fiscal-page .tab-content.active' ).not( target );

		$nav.find( 'a' ).removeClass( 'active' );
		$link.addClass( 'active' );
		if ( 'function' === typeof revealActive ) {
			revealActive();
		}
		highlightSubmenu( target );

		if ( push && window.history.pushState ) {
			window.history.pushState( null, '', target );
		}

		window.clearTimeout( leaveTimer );
		$( '.dotes-fiscal-page .tab-content' ).not( $current ).not( target ).removeClass( 'active is-leaving' ).hide();

		if ( ! $current.length || reduceMotion ) {
			$current.removeClass( 'active is-leaving' ).hide();
			show( target );
			return;
		}
		$current.addClass( 'is-leaving' );
		leaveTimer = window.setTimeout( function () {
			$current.removeClass( 'active is-leaving' ).hide();
			show( target );
		}, 120 );
	}

	$nav.on( 'click', 'a', function ( e ) {
		e.preventDefault();
		var target = $( this ).attr( 'href' );
		if ( ! $( this ).hasClass( 'active' ) || ! $( target ).hasClass( 'active' ) ) {
			activate( target, true );
		}
	} );

	// Submenu items "dotes-fiscal#tab-x" while already on the page.
	$( document ).on( 'click', '#adminmenu .wp-submenu a[href*="dotes-fiscal#tab-"]', function ( e ) {
		var target = '#' + $( this ).attr( 'href' ).split( '#' )[ 1 ];
		if ( $( target ).length ) {
			e.preventDefault();
			activate( target, true );
		}
	} );

	// Links inside the tabs that open another tab, optionally scrolling to a section.
	$( document ).on( 'click', 'a.dotes-tab-link', function ( e ) {
		var target = $( this ).attr( 'href' );
		if ( ! target || '#' !== target.charAt( 0 ) || ! $( target ).length ) {
			return;
		}
		e.preventDefault();
		activate( target, true );
		window.scrollTo( { top: 0, behavior: reduceMotion ? 'auto' : 'smooth' } );
		var $section = $( $( this ).data( 'scroll-to' ) || [] );
		if ( $section.length ) {
			window.setTimeout( function () {
				$( 'html, body' ).animate( { scrollTop: $section.offset().top - 50 }, 300 );
			}, reduceMotion ? 0 : 140 );
		}
	} );

	$( window ).on( 'popstate hashchange', function () {
		var hash = window.location.hash;
		if ( hash && $( hash ).length && $nav.find( 'a[href="' + hash + '"]' ).length ) {
			activate( hash, false );
		}
	} );

	// After saving, options.php sends the user back to the referer: keep the tab of the form.
	$( document ).on( 'submit', '.dotes-fiscal-page form', function () {
		var $referer = $( this ).find( 'input[name="_wp_http_referer"]' );
		var tab = $( '.dotes-fiscal-page .tab-content.active' ).attr( 'id' );
		if ( $referer.length && tab ) {
			$referer.val( $referer.val().split( '#' )[ 0 ] + '#' + tab );
		}
	} );

	// Forms that ask for a confirmation (data-confirm).
	$( document ).on( 'submit', '.dotes-fiscal-page form[data-confirm]', function ( e ) {
		if ( ! window.confirm( $( this ).data( 'confirm' ) ) ) {
			e.preventDefault();
			e.stopImmediatePropagation();
		}
	} );

	// Sub-tabs (Support tab and add-on tabs): .dotes-subtabs > .dotes-subtabs-nav + .subtab-content.
	function activateSubtab( $wrap, target ) {
		$wrap.find( '> .dotes-subtabs-nav a' ).removeClass( 'active' ).filter( '[href="' + target + '"]' ).addClass( 'active' );
		$wrap.find( '> .subtab-content' ).removeClass( 'active' ).hide().filter( target ).addClass( 'active' ).show();
	}

	$( '.dotes-fiscal-page .dotes-subtabs' ).each( function () {
		var $wrap = $( this );
		var first = $wrap.find( '> .dotes-subtabs-nav a' ).first().attr( 'href' );
		if ( first ) {
			activateSubtab( $wrap, first );
		}
	} );

	$( document ).on( 'click', '.dotes-fiscal-page .dotes-subtabs-nav a', function ( e ) {
		e.preventDefault();
		activateSubtab( $( this ).closest( '.dotes-subtabs' ), $( this ).attr( 'href' ) );
	} );

	$( document ).on( 'click', '.dotes-fiscal-page a.dotes-open-subtab', function ( e ) {
		var target = $( this ).attr( 'href' );
		var $wrap = $( target ).closest( '.dotes-subtabs' );
		if ( $wrap.length ) {
			e.preventDefault();
			activateSubtab( $wrap, target );
		}
	} );

	// "Unsaved changes" hint on the save bars of the settings form.
	var $form = $( '#dotes-fiscal-settings-form' );
	if ( $form.length ) {
		var initial = $form.serialize();
		var hint = ( window.wp && wp.i18n ) ? wp.i18n.__( 'Unsaved changes', 'dotes-fiscal' ) : 'Unsaved changes';
		var dirty = false;
		$form.on( 'input change', function () {
			dirty = $form.serialize() !== initial;
			$form.find( '.dotes-savebar__hint' ).text( dirty ? hint : '' );
		} );
		$form.on( 'submit', function () {
			dirty = false;
		} );
		$( window ).on( 'beforeunload', function () {
			return dirty ? hint : undefined;
		} );
	}

	// One line of tabs that scrolls sideways: arrows and fades on the side with more tabs,
	// the mouse wheel scrolls it, and the active tab is always brought into view.
	var $list = $nav.children( 'ul' );
	var list = $list.get( 0 );
	var arrow = function ( side, label ) {
		return $( '<button type="button" tabindex="-1"></button>' )
			.addClass( 'dotes-tabs-scroll is-' + side )
			.attr( 'aria-label', label )
			.append( '<span class="dashicons dashicons-arrow-' + ( 'prev' === side ? 'left' : 'right' ) + '-alt2" aria-hidden="true"></span>' );
	};
	var __ = ( window.wp && wp.i18n ) ? wp.i18n.__ : function ( text ) {
		return text;
	};
	$nav.append( arrow( 'prev', __( 'Previous tabs', 'dotes-fiscal' ) ), arrow( 'next', __( 'Next tabs', 'dotes-fiscal' ) ) );

	function syncArrows() {
		if ( ! list ) {
			return;
		}
		var max = list.scrollWidth - list.clientWidth;
		$nav.toggleClass( 'can-prev', list.scrollLeft > 2 ).toggleClass( 'can-next', list.scrollLeft < max - 2 );
	}

	function revealActive() {
		var $active = $list.find( 'a.active' ).parent();
		if ( ! list || ! $active.length ) {
			return;
		}
		var left = $active.position().left + list.scrollLeft;
		var right = left + $active.outerWidth();
		var pad = 60;
		if ( left - pad < list.scrollLeft ) {
			list.scrollLeft = Math.max( 0, left - pad );
		} else if ( right + pad > list.scrollLeft + list.clientWidth ) {
			list.scrollLeft = right + pad - list.clientWidth;
		}
	}

	$nav.on( 'click', '.dotes-tabs-scroll', function () {
		var step = Math.max( 160, list.clientWidth * 0.7 );
		list.scrollBy( { left: $( this ).hasClass( 'is-prev' ) ? -step : step, behavior: reduceMotion ? 'auto' : 'smooth' } );
	} );
	$list.on( 'scroll', syncArrows );
	$( window ).on( 'resize', function () {
		syncArrows();
		revealActive();
	} );
	if ( list ) {
		list.addEventListener( 'wheel', function ( e ) {
			if ( list.scrollWidth <= list.clientWidth || Math.abs( e.deltaX ) > Math.abs( e.deltaY ) ) {
				return;
			}
			e.preventDefault();
			list.scrollLeft += e.deltaY;
		}, { passive: false } );
	}
	$( document ).on( 'dotesFiscal:tabShown', function () {
		revealActive();
		syncArrows();
	} );
	// Tab widths change when the fonts and emoji finish loading.
	$( window ).on( 'load', function () {
		revealActive();
		syncArrows();
	} );
	if ( document.fonts && document.fonts.ready ) {
		document.fonts.ready.then( function () {
			revealActive();
			syncArrows();
		} );
	}

	var start = window.location.hash;
	if ( ! start || ! $nav.find( 'a[href="' + start + '"]' ).length ) {
		start = $nav.find( 'a' ).first().attr( 'href' );
	}
	$( '.dotes-fiscal-page .tab-content' ).removeClass( 'active' ).hide();
	activate( start, false );
	syncArrows();
} );
